import { baseApi } from "./baseApi";


export const notificationApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getNotifications: builder.query({
            query: ({ unread, type, limit = 50, offset = 0 } = {}) => {
                const params = {
                    limit,
                    offset,
                };

                if (unread !== undefined) {
                    params.unread = unread;
                }

                if (type) {
                    params.type = type;
                }

                return {
                    url: "/notifications",
                    method: "GET",
                    params,
                };
            },

            providesTags: (result) => {
                const notifications = Array.isArray(result) ? result : [];

                return [
                    {
                        type: "Notification",
                        id: "LIST",
                    },
                    {
                        type: "Notification",
                        id: "UNREAD_COUNT",
                    },
                    ...notifications.map((notification) => ({
                        type: "Notification",
                        id: notification.id,
                    })),
                ];
            },
        }),

        markNotificationRead: builder.mutation({
            query: (notificationId) => ({
                url: `/notifications/${notificationId}/read`,
                method: "PATCH",
            }),

            invalidatesTags: (result, error, notificationId) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Notification",
                        id: notificationId,
                    },
                    {
                        type: "Notification",
                        id: "LIST",
                    },
                    {
                        type: "Notification",
                        id: "UNREAD_COUNT",
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),

        markAllNotificationsRead: builder.mutation({
            query: () => ({
                url: "/notifications/read-all",
                method: "PATCH",
            }),

            invalidatesTags: (result, error) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Notification",
                        id: "LIST",
                    },
                    {
                        type: "Notification",
                        id: "UNREAD_COUNT",
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),
    }),
});

export const {
    useGetNotificationsQuery,
    useLazyGetNotificationsQuery,
    useMarkNotificationReadMutation,
    useMarkAllNotificationsReadMutation,
} = notificationApi;
