import {
    baseApi,
} from "./baseApi";


export const friendRequestApi =
    baseApi.injectEndpoints({

        endpoints:
            (builder) => ({

                getFriendRequests:
                    builder.query({

                        query: ({
                            type = "all",
                            status,
                        } = {}) => ({

                            url: "/friend-request",

                            method: "GET",

                            params: {
                                type,
                                ...(status
                                    ? { status }
                                    : {}),
                            },
                        }),

                        providesTags:
                            (result) => {

                                const baseTag = [
                                    {
                                        type:
                                            "FriendRequest",
                                        id:
                                            "LIST",
                                    },
                                ];


                                if (
                                    !Array.isArray(
                                        result
                                    )
                                ) {
                                    return baseTag;
                                }


                                return [
                                    ...baseTag,

                                    ...result.map(
                                        (
                                            request
                                        ) => ({
                                            type:
                                                "FriendRequest",
                                            id:
                                                request.id,
                                        })
                                    ),
                                ];
                            },
                    }),


                sendFriendRequest:
                    builder.mutation({

                        query: (
                            receiver
                        ) => ({

                            url:
                                "/friend-request",

                            method:
                                "POST",

                            body: {
                                receiver,
                            },
                        }),

                        invalidatesTags: (
                            result,
                            error
                        ) => {

                            if (error) {
                                return [];
                            }


                            return [
                                {
                                    type:
                                        "FriendRequest",
                                    id:
                                        "LIST",
                                },

                                "UserSearch",
                            ];
                        },
                    }),


                acceptFriendRequest:
                    builder.mutation({

                        query: (
                            requestId
                        ) => ({

                            url:
                                `/friend-request/${requestId}/accept`,

                            method:
                                "PUT",
                        }),

                        invalidatesTags: (
                            result,
                            error,
                            requestId
                        ) => {

                            if (error) {
                                return [];
                            }


                            return [
                                {
                                    type:
                                        "FriendRequest",
                                    id:
                                        requestId,
                                },

                                {
                                    type:
                                        "FriendRequest",
                                    id:
                                        "LIST",
                                },

                                "UserSearch",
                            ];
                        },
                    }),


                rejectFriendRequest:
                    builder.mutation({

                        query: (
                            requestId
                        ) => ({

                            url:
                                `/friend-request/${requestId}/reject`,

                            method:
                                "PUT",
                        }),

                        invalidatesTags: (
                            result,
                            error,
                            requestId
                        ) => {

                            if (error) {
                                return [];
                            }


                            return [
                                {
                                    type:
                                        "FriendRequest",
                                    id:
                                        requestId,
                                },

                                {
                                    type:
                                        "FriendRequest",
                                    id:
                                        "LIST",
                                },

                                "UserSearch",
                            ];
                        },
                    }),


                deleteFriendRequest:
                    builder.mutation({

                        query: (
                            requestId
                        ) => ({

                            url:
                                `/friend-request/${requestId}`,

                            method:
                                "DELETE",
                        }),

                        invalidatesTags: (
                            result,
                            error,
                            requestId
                        ) => {

                            if (error) {
                                return [];
                            }


                            return [
                                {
                                    type:
                                        "FriendRequest",
                                    id:
                                        requestId,
                                },

                                {
                                    type:
                                        "FriendRequest",
                                    id:
                                        "LIST",
                                },

                                "UserSearch",
                            ];
                        },
                    }),

            }),
    });


export const {

    useGetFriendRequestsQuery,

    useSendFriendRequestMutation,

    useAcceptFriendRequestMutation,

    useRejectFriendRequestMutation,

    useDeleteFriendRequestMutation,

} = friendRequestApi;
