import { baseApi } from "./baseApi";


export const reportApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        // =========================
        // USER — SUBMIT REPORT
        // =========================
        submitReport: builder.mutation({
            query: ({
                reportedUserId,
                chatId,
                messageId,
                reason,
                description,
                blockUser = false,
            }) => {
                const body = {
                    reported_user_id: reportedUserId,
                    chat_id: chatId,
                    reason,
                    block_user: Boolean(blockUser),
                };

                if (messageId != null) {
                    body.message_id = messageId;
                }

                if (description?.trim()) {
                    body.description = description.trim();
                }

                return {
                    url: "/reports",
                    method: "POST",
                    body,
                };
            },

            invalidatesTags: (result, error) => {
                if (error) {
                    return [];
                }

                const tags = [
                    {
                        type: "Report",
                        id: "MY_LIST",
                    },
                    {
                        type: "Report",
                        id: "ADMIN_LIST",
                    },
                    {
                        type: "Report",
                        id: "LIST",
                    },
                ];

                if (result?.blocked === true) {
                    tags.push({
                        type: "Block",
                        id: "LIST",
                    });
                }

                return tags;
            },
        }),

        // =========================
        // USER — MY REPORTS
        // =========================
        getMyReports: builder.query({
            query: () => ({
                url: "/reports/my",
                method: "GET",
            }),

            providesTags: (result) => {
                const reports = Array.isArray(result?.reports)
                    ? result.reports
                    : Array.isArray(result)
                    ? result
                    : [];

                return [
                    {
                        type: "Report",
                        id: "MY_LIST",
                    },
                    ...reports.map((report) => ({
                        type: "Report",
                        id: report.id,
                    })),
                ];
            },
        }),

        // =========================
        // ADMIN — REPORT LIST
        // =========================
        getAdminReports: builder.query({
            query: ({ status, limit = 50, offset = 0 } = {}) => {
                const params = {
                    limit,
                    offset,
                };

                if (status) {
                    params.status = status;
                }

                return {
                    url: "/admin/reports",
                    method: "GET",
                    params,
                };
            },

            providesTags: (result) => {
                const reports = Array.isArray(result?.reports)
                    ? result.reports
                    : Array.isArray(result)
                    ? result
                    : [];

                return [
                    {
                        type: "Report",
                        id: "ADMIN_LIST",
                    },
                    ...reports.map((report) => ({
                        type: "Report",
                        id: report.id,
                    })),
                ];
            },
        }),

        // =========================
        // ADMIN — SINGLE REPORT
        // =========================
        getAdminReportById: builder.query({
            query: (reportId) => ({
                url: `/admin/reports/${reportId}`,
                method: "GET",
            }),

            providesTags: (result, error, reportId) => [
                {
                    type: "Report",
                    id: reportId,
                },
            ],
        }),

        // =========================
        // ADMIN — UPDATE STATUS
        // =========================
        updateReportStatus: builder.mutation({
            query: ({ reportId, status, adminNote }) => {
                const body = {
                    status,
                };

                if (adminNote !== undefined) {
                    body.admin_note = adminNote?.trim() || "";
                }

                return {
                    url: `/admin/reports/${reportId}/status`,
                    method: "PATCH",
                    body,
                };
            },

            invalidatesTags: (result, error, { reportId }) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Report",
                        id: reportId,
                    },
                    {
                        type: "Report",
                        id: "ADMIN_LIST",
                    },
                ];
            },
        }),
    }),
});

export const {
    useSubmitReportMutation,
    useGetMyReportsQuery,
    useGetAdminReportsQuery,
    useGetAdminReportByIdQuery,
    useUpdateReportStatusMutation,
} = reportApi;
