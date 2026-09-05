import { baseApi } from "./baseApi";

export const adminReportApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getAdminReports: builder.query({
            query: ({ status, limit = 50, offset = 0 } = {}) => ({
                url: "/admin/reports",
                method: "GET",
                params: {
                    ...(status ? { status } : {}),
                    limit,
                    offset,
                },
            }),
            transformResponse: (res) => (Array.isArray(res?.reports) ? res.reports : []),
            providesTags: (result) => [
                { type: "Report", id: "ADMIN_LIST" },
                { type: "Report", id: "LIST" },
                ...(Array.isArray(result)
                    ? result.map((r) => ({ type: "Report", id: r.id }))
                    : []),
            ],
        }),

        getAdminReportById: builder.query({
            query: (reportId) => ({
                url: `/admin/reports/${reportId}`,
                method: "GET",
            }),
            transformResponse: (res) => res?.report || res,
            providesTags: (result, error, reportId) => [
                { type: "Report", id: reportId },
            ],
        }),

        updateAdminReportStatus: builder.mutation({
            query: ({ reportId, status, admin_note }) => ({
                url: `/admin/reports/${reportId}/status`,
                method: "PATCH",
                body: {
                    status,
                    ...(admin_note !== undefined ? { admin_note } : {}),
                },
            }),
            invalidatesTags: (result, error, { reportId }) => [
                { type: "Report", id: reportId },
                { type: "Report", id: "LIST" },
            ],
        }),
    }),
});

export const {
    useGetAdminReportsQuery,
    useGetAdminReportByIdQuery,
    useUpdateAdminReportStatusMutation,
} = adminReportApi;
