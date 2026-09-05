import {
    baseApi,
} from "./baseApi";


export const uploadApi =
    baseApi.injectEndpoints({
        endpoints:
            (builder) => ({

                uploadGroupIcon:
                    builder.mutation({
                        query:
                            (file) => {
                                const formData =
                                    new FormData();

                                formData.append(
                                    "icon",
                                    file
                                );

                                return {
                                    url:
                                        "/upload/group-icon",

                                    method:
                                        "POST",

                                    body:
                                        formData,
                                };
                            },
                    }),

            }),
    });


export const {
    useUploadGroupIconMutation,
} = uploadApi;
