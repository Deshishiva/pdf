import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:4000",
  timeout: 120000
});

export default API;
