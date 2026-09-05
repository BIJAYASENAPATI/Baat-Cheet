import {
    baseApi,
} from "./baseApi";


export const userApi =
    baseApi.injectEndpoints({

        endpoints:
            (builder) => ({

                // ============================================
                // GET CURRENT USER PROFILE
                // ============================================

                getMyProfile:
                    builder.query({

                        query:
                            () => ({

                                url:
                                    "/users/profile",

                                method:
                                    "GET",
                            }),

                        providesTags:
                            ["User"],
                    }),


                // ============================================
                // UPDATE CURRENT USER PROFILE
                // ============================================

                updateMyProfile:
                    builder.mutation({

                        query:
                            (body) => ({

                                url:
                                    "/users/profile",

                                method:
                                    "PUT",

                                body,
                            }),

                        invalidatesTags:
                            ["User"],
                    }),


                // ============================================
                // UPLOAD AVATAR
                // ============================================

                uploadProfileAvatar:
                    builder.mutation({

                        query:
                            (formData) => ({

                                url:
                                    "/upload/profile",

                                method:
                                    "POST",

                                body:
                                    formData,
                            }),

                        invalidatesTags:
                            ["User"],
                    }),


                // ============================================
                // SEARCH USERS
                // ============================================

                searchUsers:
                    builder.query({

                        query:
                            (queryTerm) => ({

                                url:
                                    "/users/search",

                                method:
                                    "GET",

                                params: {
                                    q: queryTerm,
                                },
                            }),

                        providesTags:
                            ["UserSearch"],
                    }),


                // ============================================
                // GET PUBLIC/OTHER USER PROFILE
                // ============================================

                getUserProfile:
                    builder.query({

                        query:
                            (phoneNumber) => ({

                                url:
                                    `/user/${encodeURIComponent(
                                        phoneNumber
                                    )}`,

                                method:
                                    "GET",
                            }),

                        providesTags: (
                            result,
                            error,
                            phoneNumber
                        ) => [
                            {
                                type: "User",
                                id:
                                    phoneNumber,
                            },
                        ],
                    }),


                // ============================================
                // ADMIN USER LISTING & LOOKUP
                // ============================================

                getAdminUsers: builder.query({
                    query: ({ limit = 50, offset = 0 } = {}) => ({
                        url: "/users",
                        params: {
                            limit,
                            offset,
                        },
                    }),
                    providesTags: (result) => [
                        { type: "AdminUser", id: "LIST" },
                        ...(Array.isArray(result)
                            ? result.map((user) => ({
                                  type: "AdminUser",
                                  id: user.phone_number,
                              }))
                            : []),
                    ],
                }),

                searchAdminUsers: builder.query({
                    query: (q) => ({
                        url: "/users/search",
                        params: {
                            q,
                        },
                    }),
                    providesTags: (result) => [
                        { type: "AdminUser", id: "SEARCH" },
                        ...(Array.isArray(result)
                            ? result.map((user) => ({
                                  type: "AdminUser",
                                  id: user.phone_number,
                              }))
                            : []),
                    ],
                }),

                getAdminUser: builder.query({
                    query: (userId) => `/user/${encodeURIComponent(userId)}`,
                    providesTags: (_result, _error, userId) => [
                        { type: "AdminUser", id: userId },
                    ],
                }),

            }),
    });


export const {

    useGetMyProfileQuery,

    useUpdateMyProfileMutation,

    useUploadProfileAvatarMutation,

    useSearchUsersQuery,

    useGetUserProfileQuery,

    useGetAdminUsersQuery,

    useSearchAdminUsersQuery,

    useGetAdminUserQuery,

} = userApi;
