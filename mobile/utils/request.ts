import axios, { AxiosError, AxiosRequestConfig, isAxiosError } from "axios";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://10.112.4.243:8000";

export interface ResponseWrapper<T> {
  status: string;
  data: T;
}

export type Query = Record<
  string,
  string | boolean | number | undefined | null
>;

function onSuccess<T>(response: T) {
  return response;
}

function onError(error: Error | AxiosError) {
  if (isAxiosError(error) && error.response) {

    const { response } = error;
    if (process.env.NODE_ENV === "development") {
      if (typeof response.data === "object" && response.data !== null) {
        const responseData = response.data as Record<string, unknown>;
        delete responseData.image;
      }
      console.log("~~~~~~~~~~~~~~~ Request error ~~~~~~~~~~~~~~~");
      console.log(JSON.stringify(response, null, 2));
    }
  }
  return Promise.reject(error);
}

const request = axios.create({
  baseURL: API_BASE_URL,
  responseType: "json",
  withCredentials: true,
});

request.interceptors.request.use(async (config) => {

  return config;
});

export default {
  get: <T>(url: string, config?: AxiosRequestConfig<unknown>) =>
    request.get<T>(url, config).then(onSuccess, onError),
  delete: <T>(url: string, config?: AxiosRequestConfig<unknown>) =>
    request.delete<T>(url, config).then(onSuccess, onError),
  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig<unknown>) =>
    request.post<T>(url, data, config).then(onSuccess, onError),
  put: <T>(url: string, data: unknown, config?: AxiosRequestConfig<unknown>) =>
    request.put<T>(url, data, config).then(onSuccess, onError),
  patch: <T>(url: string, data: unknown, config?: AxiosRequestConfig<unknown>) =>
    request.patch<T>(url, data, config).then(onSuccess, onError),
  postForm: <T>(url: string, data: unknown, config?: AxiosRequestConfig<unknown>) =>
    request.postForm<T>(url, data, config).then(onSuccess, onError),
};
