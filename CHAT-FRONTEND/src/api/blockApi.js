import {
    baseApi,
} from "./baseApi";


export const blockApi =
    baseApi.injectEndpoints({

        endpoints:
            (builder) => ({

                getBlockedUsers:
                    builder.query({

                        query: () => ({

                            url: "/block",

                            method: "GET",
                        }),

                        providesTags: (result) => {

                            const baseTag = [
                                {
                                    type: "Block",
                                    id: "LIST",
                                },
                            ];


                            if (!Array.isArray(result)) {
                                return baseTag;
                            }


                            return [
                                ...baseTag,

                                ...result.map(
                                    (record) => ({
                                        type: "Block",
                                        id:
                                            record.id ||
                                            record.blocked,
                                    })
                                ),
                            ];
                        },
                    }),


                blockUser:
                    builder.mutation({

                        query: (blockedPhoneNumber) => ({

                            url: "/block",

                            method: "POST",

                            body: {
                                blocked: blockedPhoneNumber,
                            },
                        }),

                        invalidatesTags: (result, error) => {

                            if (error) {
                                return [];
                            }


                            return [
                                {
                                    type: "Block",
                                    id: "LIST",
                                },
                                {
                                    type: "FriendRequest",
                                    id: "LIST",
                                },
                                "UserSearch",
                            ];
                        },
                    }),


                unblockUser:
                    builder.mutation({

                        query: (blockedPhoneNumber) => ({

                            url: "/block",

                            method: "DELETE",

                            body: {
                                blocked: blockedPhoneNumber,
                            },
                        }),

                        invalidatesTags: (result, error) => {

                            if (error) {
                                return [];
                            }


                            return [
                                {
                                    type: "Block",
                                    id: "LIST",
                                },
                                {
                                    type: "FriendRequest",
                                    id: "LIST",
                                },
                                "UserSearch",
                            ];
                        },
                    }),

            }),
    });


export const {

    useGetBlockedUsersQuery,

    useBlockUserMutation,

    useUnblockUserMutation,

} = blockApi;
