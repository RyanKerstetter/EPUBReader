package org.ryan.service;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;

import org.ryan.model.Book;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

@Service
public class EpubService {

    public Book parseMetadata(MultipartFile file) throws IOException {
        // We store the files in a map because we need to read container.xml 
        // BEFORE we can find the .opf file, and they might appear in any order in the ZIP.
        Map<String, byte[]> zipContent = new HashMap<>();
        
        try (ZipInputStream zis = new ZipInputStream(file.getInputStream())) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.getName().equals("META-INF/container.xml") || entry.getName().endsWith(".opf")) {
                    zipContent.put(entry.getName(), readAllBytes(zis));
                }
                zis.closeEntry();
            }
        }

        try {
            // 1. Parse META-INF/container.xml to find the rootfile path
            String opfPath = findOpfPath(zipContent.get("META-INF/container.xml"));
            
            // 2. Parse the actual .opf file
            byte[] opfBytes = zipContent.get(opfPath);
            if (opfBytes == null) throw new RuntimeException("OPF file not found at path: " + opfPath);
            
            return extractFromOpf(opfBytes);
        } catch (Exception e) {
            throw new IOException("Failed to parse EPUB structure: " + e.getMessage());
        }
    }

    private String findOpfPath(byte[] containerXml) throws Exception {
        Document doc = parseXml(containerXml);
        // Look for <rootfile full-path="..."/>
        NodeList rootfiles = doc.getElementsByTagName("rootfile");
        if (rootfiles.getLength() > 0) {
            return ((Element) rootfiles.item(0)).getAttribute("full-path");
        }
        throw new RuntimeException("No rootfile found in container.xml");
    }

    private Book extractFromOpf(byte[] opfContent) throws Exception {
        Document doc = parseXml(opfContent);
        Book book = new Book();

        // Metadata tags are usually dc:title and dc:creator
        book.setTitle(getTagValue(doc, "dc:title", "Unknown Title"));
        book.setAuthor(getTagValue(doc, "dc:creator", "Unknown Author"));
        System.out.println(book.getAuthor());
        System.out.println(book.getTitle());

        return book;
    }

    // Helper: Safely get XML tag text
    private String getTagValue(Document doc, String tagName, String defaultValue) {
        NodeList list = doc.getElementsByTagName(tagName);
        if (list.getLength() > 0) {
            return list.item(0).getTextContent();
        }
        return defaultValue;
    }

    // Helper: Parse bytes into an XML Document
    private Document parseXml(byte[] bytes) throws Exception {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(false); // Keeps it simple for basic metadata
        DocumentBuilder builder = factory.newDocumentBuilder();
        return builder.parse(new ByteArrayInputStream(bytes));
    }

    // Helper: Read Zip stream into byte array
    private byte[] readAllBytes(InputStream is) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] data = new byte[1024];
        int nRead;
        while ((nRead = is.read(data, 0, data.length)) != -1) {
            buffer.write(data, 0, nRead);
        }
        return buffer.toByteArray();
    }
}