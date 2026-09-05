import {
    normalizePhoneNumber,
} from "./userIdentity";


export const FRIENDSHIP_STATE = {

    NONE:
        "NONE",

    OUTGOING_PENDING:
        "OUTGOING_PENDING",

    INCOMING_PENDING:
        "INCOMING_PENDING",

    FRIENDS:
        "FRIENDS",
};


const normalizeIdentity = (
    value
) => {

    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }


    return String(value)
        .trim();
};


export const getFriendshipState = ({

    requests,
    currentUserPhone,
    otherUserPhone,

}) => {

    if (
        !Array.isArray(requests) ||
        !currentUserPhone ||
        !otherUserPhone
    ) {

        return {
            state:
                FRIENDSHIP_STATE.NONE,

            request:
                null,
        };
    }


    const current =
        normalizeIdentity(
            currentUserPhone
        );


    const other =
        normalizeIdentity(
            otherUserPhone
        );


    const relation =
        requests.find(
            (request) => {

                const sender =
                    normalizeIdentity(
                        request?.sender
                    );


                const receiver =
                    normalizeIdentity(
                        request?.receiver
                    );


                return (
                    (
                        sender === current &&
                        receiver === other
                    ) ||
                    (
                        sender === other &&
                        receiver === current
                    )
                );
            }
        );


    if (!relation) {

        return {
            state:
                FRIENDSHIP_STATE.NONE,

            request:
                null,
        };
    }


    if (
        relation.status ===
        "accepted"
    ) {

        return {
            state:
                FRIENDSHIP_STATE.FRIENDS,

            request:
                relation,
        };
    }


    if (
        relation.status !==
        "pending"
    ) {

        return {
            state:
                FRIENDSHIP_STATE.NONE,

            request:
                relation,
        };
    }


    if (
        normalizeIdentity(
            relation.sender
        ) === current
    ) {

        return {
            state:
                FRIENDSHIP_STATE.OUTGOING_PENDING,

            request:
                relation,
        };
    }


    return {
        state:
            FRIENDSHIP_STATE.INCOMING_PENDING,

        request:
            relation,
    };
};


export const getFriendFromRequest = (
    request,
    currentUserPhone
) => {
    if (!request) {
        return null;
    }

    const currentPhone =
        normalizePhoneNumber(
            currentUserPhone
        );

    const sender =
        request.senderUser;

    const receiver =
        request.receiverUser;

    const senderPhone =
        normalizePhoneNumber(
            sender?.phone_number
        );

    const receiverPhone =
        normalizePhoneNumber(
            receiver?.phone_number
        );


    if (
        senderPhone &&
        senderPhone === currentPhone
    ) {
        return receiver || null;
    }


    if (
        receiverPhone &&
        receiverPhone === currentPhone
    ) {
        return sender || null;
    }


    return null;
};
