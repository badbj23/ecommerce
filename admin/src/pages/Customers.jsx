import {useQuery} from "@tanstack/react-query"
import { custyApi } from "../lib/api.js";
import { formatDate } from "../lib/utils.js";

function CustomersPage() {

    const {data, isLoading} = useQuery({
        queryKey: ["customers"],
        queryFn: custyApi.getAll
    });

    const custys = data?.custys || []

    return <div className="spacey-6">
        <div>
            <h1 className="text-2xl font-bold">Custys</h1>
            <p className="text-base-content/70 mt-1">
                {custys.length} {custys.length === 1 ? "custy" : "custys"} registered
            </p>
        </div>

        {/* Custy Table */}
        <div className="card bg-base-100 shadow-xl">
            <div className="card-body">
                {isLoading ? (
                    <div className="flex justify-center py-12">
                        <span className="loading loading-spinner loading-lg"></span>
                    </div>
                ) : custys.length === 0 ? (
                    <div className="text-center py-12 text-base-content/60">
                        <p className="text-xl font-semibold mb-2">No Custys Yet</p>
                        <p className="text-sm">Custys will appear here</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="table">
                            <thead>
                            <tr>
                                <th>Custy</th>
                                <th>Email</th>
                                <th>Addresses</th>
                                <th>Wishlist</th>
                                <th>Joined Date</th>
                            </tr>
                            </thead>
                            <tbody>
                            {custys.map(custys => (
                                <tr key={custys._id}>
                                    <td className="flex items-center gap-3">
                                        <div className="avatar-placeholder">
                                            <div className="bg-primary text-primary-content rounded-full w-12">
                                                <img src={custys.imageUrl}
                                                     alt={custys.name}
                                                     className="w-12 h-12 rounded-full" />
                                            </div>
                                        </div>
                                        <div className="font-semibold">{custys.name}</div>
                                    </td>

                                    <td>{custys.email}</td>
                                    <td>
                                        <div className="badge badge-ghost">
                                            {custys.address?.length || 0} address(es)
                                        </div>
                                    </td>
                                    <td>
                                        <div className="badge badge-ghost">
                                            {custys.wishlist?.length || 0} item(s)
                                        </div>
                                    </td>
                                    <td>
                                        <span className="text-sm opacity-60">{formatDate(custys.createdAt)}</span>
                                    </td>


                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    </div>


}

export default CustomersPage;
