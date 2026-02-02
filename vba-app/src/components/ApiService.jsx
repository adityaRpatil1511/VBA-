import axios from 'axios';

const API_URL = '/api'; // Using proxy

export const decomposeProject = (data) => {
    return axios.post(`${API_URL}/decompose`, data);
};

export const validateTasks = (tasks) => {
    return axios.post(`${API_URL}/validate`, { tasks });
};

export const getClarifications = (description) => {
    return axios.post(`${API_URL}/clarify`, { description });
};