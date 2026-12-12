import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const client = axios.create({
    baseURL: API_BASE,
    timeout: 30000,
});

export const certApi = {
    getKeys: () => client.get('/keys').then((res) => res.data),
    rotateKeys: (password) => client.post('/keys/rotate', { password }).then((res) => res.data),
    generateUserKeypair: () => client.post('/keys/generate-user').then((res) => res.data),
    issueCertificate: (payload) => client.post('/issue', payload).then((res) => res.data),
    issueCustomCertificate: (formData) => client.post('/issue-custom', formData).then((res) => res.data),
    getHistory: () => client.get('/history').then((res) => res.data),

    verifyCertificate: (file, publicKeyB64 = '') => {
        const formData = new FormData();
        formData.append('file', file);
        if (publicKeyB64 && publicKeyB64.trim()) {
            formData.append('public_key_b64', publicKeyB64.trim());
        }
        return client.post('/verify', formData).then((res) => res.data);
    },

    simulateAttack: (file, attackType, param = 0) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('attack_type', attackType);
        formData.append('param', String(param));
        return client.post('/simulate-attack', formData).then((res) => res.data);
    },
};

export function base64PngToFile(base64Str, filename = 'certificate.png') {
    const byteChars = atob(base64Str);
    const byteNumbers = new Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'image/png' });
    return new File([blob], filename, { type: 'image/png' });
}