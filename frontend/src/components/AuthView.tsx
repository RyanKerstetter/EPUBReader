import React, { useState } from 'react';
import { login, register } from '../lib/authService';

interface AuthViewProps {
  onLoginSuccess: (username: string) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [output, setOutput] = useState('');

  const log = (message: string, data: any) => {
    const timestamp = new Date().toLocaleTimeString();
    setOutput(
      `[${timestamp}] ${message}\n${JSON.stringify(data, null, 2)}\n\n` + output
    );
  };

  const handleRegister = async () => {
    try {
      const result = await register(username, password);
      log('Register Attempt:', result);
    } catch (err) {
      log('Register Error:', err);
    }
  };

  const handleLogin = async () => {
    try {
      const result = await login(username, password);
      if (result.token) {
        localStorage.setItem('jwt_token', result.token);
        onLoginSuccess(username);
      } else {
        log('Login Failed', result);
      }
    } catch (err) {
      log('Login Error:', err);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '400px' }}>
      <h2>Login / Register</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          style={{ width: '100%', marginBottom: '10px', padding: '8px' }}
        />
        <br />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ width: '100%', marginBottom: '10px', padding: '8px' }}
        />
        <br />
        <button onClick={handleLogin} style={{ marginRight: '10px' }}>
          Login
        </button>
        <button onClick={handleRegister}>Register</button>
      </form>
      <hr />
      <pre style={{ whiteSpace: 'pre-wrap', wordWrap: 'break-word' }}>
        {output}
      </pre>
    </div>
  );
};
