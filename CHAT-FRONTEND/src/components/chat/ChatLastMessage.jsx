import { useSelector } from "react-redux";
import {
    useGetLatestMessageQuery,
} from "../../api/chatApi";

import {
    formatChatTimestamp,
} from "../../utils/dateHelpers";

import {
    getMessageLabel,
} from "../../utils/chatHelpers";


function ChatLastMessage({
    chatId,
}) {
    const { user } = useSelector((state) => state.auth || {});
    const {
        currentData: message,
        isLoading,
        isError,
    } =
        useGetLatestMessageQuery(
            chatId,
            {
                skip: !chatId,
            }
        );


    if (isLoading) {
        return (
            <p className="chat-list-subtitle">
                Loading...
            </p>
        );
    }


    if (isError) {
        return (
            <p className="chat-list-subtitle">
                Unable to load preview
            </p>
        );
    }


    return (
        <div className="chat-last-message-row">

            <p className="chat-list-subtitle">
                {message ? getMessageLabel(message, user) : "No messages yet"}
            </p>


            {
                message?.created_at && (

                    <span className="chat-list-time">
                        {
                            formatChatTimestamp(
                                message.created_at
                            )
                        }
                    </span>
                )
            }

        </div>
    );
}


export default ChatLastMessage;
