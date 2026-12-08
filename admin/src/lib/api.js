
import axiosInstance from "./axios.js";

export const productApi = {
    getAll: async (token) => {
        const { data } = await axiosInstance.get("/admin/products", {
            headers: { Authorization: `Bearer ${token}` },
        });
        return data;
    },

    create: async (formData, token) => {
        const { data } = await axiosInstance.post("/admin/products", formData, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return data;
    },

    update: async ({ id, formData, token }) => {
        const { data } = await axiosInstance.put(
            `/admin/products/${id}`,
            formData,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
        return data;
    },

    delete: async (productId, token) => {
        const { data } = await axiosInstance.delete(
            `/admin/products/${productId}`,
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
        return data;
    },
};

export const orderApi = {
    getAll: async (token) => {
        const { data } = await axiosInstance.get("/admin/orders", {
            headers: { Authorization: `Bearer ${token}` },
        });
        return data;
    },

    update: async ({ orderId, status, token }) => {
        const { data } = await axiosInstance.patch(
            `/admin/orders/${orderId}/status`,
            { status },
            {
                headers: { Authorization: `Bearer ${token}` },
            }
        );
        return data;
    },
};

export const statsApi = {
    getDashboard: async (token) => {
        const { data } = await axiosInstance.get("/admin/stats", {
            headers: { Authorization: `Bearer ${token}` },
        });
        return data;
    },
};

export const custyApi = {
    getAll: async (token) => {
        const { data } = await axiosInstance.get("/admin/customers", {
            headers: { Authorization: `Bearer ${token}` },
        });
        return data;
    },
};

