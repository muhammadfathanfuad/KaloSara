import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const client = axios.create({
    baseURL: API_BASE,
    timeout: 30000,
});

export const certApi = {
    getKeys: () => client.get('/keys').then((res) => res.data),
    rotateKeys: () => client.post('/keys/rotate').then((res) => res.data),
    issueCertificate: (payload) => client.post('/issue', payload).then((res) => res.data),
    getHistory: () => client.get('/history').then((res) => res.data),

    verifyCertificate: (file) => {
        const formData = new FormData();
        formData.append('file', file);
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