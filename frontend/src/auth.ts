import { AUTH_URL } from './api.js';
import { showShelf } from './shelf.js';

declare const google: any;

const GOOGLE_CLIENT_ID = '443279305706-sh0dvp2m5b5cpebuj3630ei92tlokt6k.apps.googleusercontent.com';

function log(message: string, data: any) {
    const output = document.getElementById('output') as HTMLPreElement;
    const timestamp = new Date().toLocaleTimeString();
    output.innerText = `[${timestamp}] ${message}\n${JSON.stringify(data, null, 2)}\n\n` + output.innerText;
}

// --- REGISTER ---
export async function register() {
    const username = (document.getElementById('loginUser') as HTMLInputElement).value;
    const password = (document.getElementById('loginPass') as HTMLInputElement).value;

    try {
        const response = await fetch(`${AUTH_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const result = await response.text();
        log("Register Attempt:", result);
    } catch (err) {
        log("Register Error:", err);
    }
}

// --- LOGIN ---
export async function login() {
    const username = (document.getElementById('loginUser') as HTMLInputElement).value;
    const password = (document.getElementById('loginPass') as HTMLInputElement).value;

    try {
        const response = await fetch(`${AUTH_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const result = await response.json();
        
        if (result.token) {
            localStorage.setItem('jwt_token', result.token);
            showShelf();
        } else {
            log("Login Failed", result);
        }
    } catch (err) {
        log("Login Error", err);
    }
}
export function initGoogleSignIn() {
    const buttonContainer = document.getElementById('googleSignInButton');
    if (!buttonContainer || typeof google === 'undefined' || !google.accounts?.id) {
        return;
    }

    google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        use_fedcm_for_supported_accounts: false
    });

    google.accounts.id.renderButton(buttonContainer, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with'
    });

    google.accounts.id.prompt();
}

async function handleGoogleCredentialResponse(response: any) {
    try {
        const idToken = response?.credential;
        if (!idToken) {
            throw new Error('Google credential missing');
        }

        const backendResponse = await fetch(`${AUTH_URL}/google`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken })
        });

        const result = await backendResponse.json();
        if (result.token) {
            localStorage.setItem('jwt_token', result.token);
            showShelf();
        } else {
            log('Google login failed', result);
        }
    } catch (err) {
        log('Google login error', err);
    }
}
