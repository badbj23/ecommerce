
import { useState } from "react";
import {
    PlusIcon,
    PencilIcon,
    Trash2Icon,
    XIcon,
    ImageIcon,
} from "lucide-react";
import {
    useQuery,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { productApi } from "../lib/api.js";
import { getStockStatusBadge } from "../lib/utils.js";
import { useAuth } from "@clerk/clerk-react";

const emptyForm = {
    name: "",
    category: "",
    price: "",
    stock: "",
    description: "",
};

function Products() {
    const queryClient = useQueryClient();

    const [showModal, setShowModal] = useState(false);
    const [actualProduct, setActualProduct] = useState(null);
    const [formData, setFormData] = useState(emptyForm);
    const [images, setImages] = useState([]);
    const [previews, setImagePreviews] = useState([]);
    const { getToken } = useAuth();

    const { data: products = [], isLoading, error } = useQuery({
        queryKey: ["products"],
        queryFn: async () => {
            const token = await getToken();
            return productApi.getAll(token);
        },
    });

    const resetForm = () => {
        setFormData(emptyForm);
        setActualProduct(null);
        setImages([]);
        setImagePreviews([]);
    };

    const closeModal = () => {
        // Revoke temporary image URLs to avoid memory leaks.
        previews.forEach((preview) => {
            if (preview.startsWith("blob:")) {
                URL.revokeObjectURL(preview);
            }
        });

        setShowModal(false);
        resetForm();
    };


    const productMutation = useMutation({
        mutationFn: ({ formData, token }) =>
            productApi.create(formData, token),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["products"] });
            closeModal();
        },
        onError: (error) => {
            console.error("Create product failed:", error.response?.data || error);
        },
    });

    const updateProduct = useMutation({
        mutationFn: productApi.update,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["products"] });
            closeModal();
        },
        onError: (error) => {
            console.error("Update product failed:", error.response?.data || error);
            alert(error.response?.data?.message || "Failed to update product.");
        },
    });


    const deleteProduct = useMutation({
        mutationFn: productApi.delete,
        onSuccess: () => {
            closeModal()
            queryClient.invalidateQueries({ queryKey: ["products"] });
        },
    });

    const handleEdit = (product) => {
        setActualProduct(product);

        setFormData({
            name: product.name || "",
            category: product.category || "",
            price: String(product.price ?? ""),
            stock: String(product.stock ?? ""),
            description: product.description || "",
        });

        setImages([]);
        setImagePreviews(product.images || []);
        setShowModal(true);
    };

    const handleImageChange = (e) => {
        const files = Array.from(e.target.files || []);

        if (files.length + (actualProduct ? previews.filter(
            (preview) => !preview.startsWith("blob:")
        ).length : 0) > 3) {
            alert("Maximum of 3 images allowed");
            return;
        }
        setImagePreviews.forEach((url) => {
            if(url.startsWith("blob:")) URL.revokeObjectURL(url);
        })
        setImages(files);
        setImagePreviews(files.map((file) => URL.createObjectURL(file)))

        // Revoke old temporary previews.
        previews.forEach((preview) => {
            if (preview.startsWith("blob:")) {
                URL.revokeObjectURL(preview);
            }
        });

        setImages(files);
        setImagePreviews((actualProduct?.images || []).concat(
            files.map((file) => URL.createObjectURL(file))
        ));
    };


    const handleSubmit = async (e) => {
        e.preventDefault();

        if (
            !formData.name.trim() ||
            !formData.category.trim() ||
            formData.price === "" ||
            formData.stock === ""
        ) {
            alert("Please fill in all required fields.");
            return;
        }

        if (!actualProduct && images.length === 0) {
            alert("Please select at least one product image.");
            return;
        }

        try {
            const token = await getToken();

            if (!token) {
                throw new Error("Authentication token is missing.");
            }

            const formDataToSend = new FormData();

            formDataToSend.append("name", formData.name);
            formDataToSend.append("category", formData.category);
            formDataToSend.append("price", formData.price);
            formDataToSend.append("stock", formData.stock);
            formDataToSend.append("description", formData.description);

            images.forEach((image) => {
                formDataToSend.append("images", image);
            });

            if (actualProduct) {
                updateProduct.mutate({
                    id: actualProduct._id,
                    formData: formDataToSend,
                    token,
                });
            } else {
                productMutation.mutate({
                    formData: formDataToSend,
                    token,
                });
            }
        } catch (error) {
            console.error("Product submission error:", error);
            alert(error.message || "Unable to save product.");
        }
    };


    const handleDelete = (product) => {
        if (window.confirm(`Delete ${product.name}?`)) {
            deleteProduct.mutate(product._id);
        }
    };

    if (isLoading) {
        return <p className="p-6">Loading products...</p>;
    }

    if (error) {
        return <p className="p-6 text-error">Failed to load products: {error.message}</p>;
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Products</h1>
                    <p className="text-base-content/70 mt-1">
                        Manage product inventory
                    </p>
                </div>

                <button
                    onClick={() => {
                        resetForm();
                        setShowModal(true);
                    }}
                    className="btn btn-primary gap-2"
                >
                    <PlusIcon className="w-5 h-5" />
                    Add Product
                </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {products.map((product) => {
                    const status = getStockStatusBadge(product.stock);

                    return (
                        <div key={product._id} className="card bg-base-100 shadow-xl">
                            <div className="card-body">
                                <div className="flex items-center gap-6">
                                    <div className="avatar">
                                        <div className="w-20 rounded-xl">
                                            <img
                                                src={product.images?.[0] || "/placeholder.png"}
                                                alt={product.name}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex-1">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <h3 className="card-title">{product.name}</h3>
                                                <p className="text-base-content/70 text-sm">
                                                    {product.category}
                                                </p>
                                            </div>

                                            <div className={`badge ${status.class}`}>
                                                {status.text}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-6 mt-4">
                                            <div>
                                                <p className="text-xs text-base-content/70">Price</p>
                                                <p className="font-bold text-lg">
                                                    ${Number(product.price).toFixed(2)}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-base-content/70">Stock</p>
                                                <p className="font-bold text-lg">
                                                    {product.stock} units
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="card-actions">
                                        <button
                                            className="btn btn-square btn-ghost"
                                            onClick={() => handleEdit(product)}
                                            aria-label={`Edit ${product.name}`}
                                        >
                                            <PencilIcon className="w-5 h-5" />
                                        </button>

                                        <button
                                            className="btn btn-square btn-ghost text-error"
                                            onClick={() => deleteProduct.mutate(product._id)}
                                            disabled={deleteProduct.isPending}
                                            aria-label={`Delete ${product.name}`}
                                        >
                                            <Trash2Icon className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {showModal && (
                <div className="modal modal-open">
                    <div className="modal-box max-w-2xl">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-xl font-bold">
                                {actualProduct ? "Edit Product" : "Add Product"}
                            </h2>

                            <button
                                type="button"
                                className="btn btn-sm btn-circle btn-ghost"
                                onClick={closeModal}
                            >
                                <XIcon className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="label">Product name</label>
                                <input
                                    className="input input-bordered w-full"
                                    value={formData.name}
                                    onChange={(e) =>
                                        setFormData({ ...formData, name: e.target.value })
                                    }
                                    required
                                />
                            </div>

                            <div>
                                <label className="label">Category</label>
                                <input
                                    className="input input-bordered w-full"
                                    value={formData.category}
                                    onChange={(e) =>
                                        setFormData({ ...formData, category: e.target.value })
                                    }
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="label">Price</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="input input-bordered w-full"
                                        value={formData.price}
                                        onChange={(e) =>
                                            setFormData({ ...formData, price: e.target.value })
                                        }
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="label">Stock</label>
                                    <input
                                        type="number"
                                        min="0"
                                        className="input input-bordered w-full"
                                        value={formData.stock}
                                        onChange={(e) =>
                                            setFormData({ ...formData, stock: e.target.value })
                                        }
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="label">Description</label>
                                <textarea
                                    className="textarea textarea-bordered w-full"
                                    value={formData.description}
                                    onChange={(e) =>
                                        setFormData({
                                            ...formData,
                                            description: e.target.value,
                                        })
                                    }
                                />
                            </div>

                            <div>
                                <label className="label">
                                    <ImageIcon className="w-4 h-4" />
                                    Product images (maximum 3)
                                </label>

                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="file-input file-input-bordered w-full"
                                    onChange={handleImageChange}
                                />

                                <div className="flex flex-wrap gap-3 mt-3">
                                    {previews.map((preview, index) => (
                                        <img
                                            key={`${preview}-${index}`}
                                            src={preview}
                                            alt={`Product preview ${index + 1}`}
                                            className="w-20 h-20 rounded-lg object-cover"
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="modal-action">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={closeModal}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={
                                        productMutation.isPending || updateProduct.isPending
                                    }
                                >
                                    {productMutation.isPending || updateProduct.isPending
                                        ? "Saving..."
                                        : actualProduct
                                            ? "Update Product"
                                            : "Create Product"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Products;







