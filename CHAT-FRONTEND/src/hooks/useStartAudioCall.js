import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import {
    getAudioCallStream,
    stopMediaStream,
    getMediaErrorMessage,
    createSilentMediaStream,
} from "../webrtc/media";
import { setCallLocalStream, clearCallSession } from "../webrtc/callSession";
import { CALL_PHASES } from "../webrtc/callConstants";
import {
    startOutgoingCall,
    setCallPhase,
    setCallError,
    resetCall,
} from "../store/slices/callSlice";

export const useStartAudioCall = () => {
    const dispatch = useDispatch();
    const phase = useSelector((state) => state.call.phase);
    const currentUser = useSelector((state) => state.auth?.user);

    const startAudioCall = useCallback(
        async ({ chat, recipient }) => {
            if (phase !== CALL_PHASES.IDLE) {
                return;
            }

            const recipientPhone = recipient?.phone_number || recipient?.user_id;
            if (!recipientPhone) {
                console.error("Cannot start audio call: recipient phone number is missing");
                return;
            }

            if (currentUser?.phone_number && recipientPhone === currentUser.phone_number) {
                dispatch(setCallError("You cannot call yourself."));
                dispatch(setCallPhase(CALL_PHASES.FAILED));
                return;
            }

            let socket = getSocket();

            // Give socket up to 2 seconds to finish connecting if reconnecting
            if (!socket || !socket.connected) {
                let attempts = 0;
                while (attempts < 10 && (!socket || !socket.connected)) {
                    await new Promise((resolve) => setTimeout(resolve, 200));
                    socket = getSocket();
                    attempts++;
                }
            }

            if (!socket?.connected) {
                dispatch(
                    setCallError("Realtime connection is unavailable. Please check connection.")
                );
                dispatch(setCallPhase(CALL_PHASES.FAILED));
                return;
            }

            // 1. Immediately set outgoing state so Call Overlay appears
            dispatch(
                startOutgoingCall({
                    chat_id: chat?.id,
                    recipient_id: recipientPhone,
                    recipient: recipient,
                    callType: "AUDIO",
                })
            );

            let stream = null;

            try {
                dispatch(setCallPhase(CALL_PHASES.REQUESTING_MEDIA));

                try {
                    stream = await getAudioCallStream();
                } catch (mediaErr) {
                    console.warn("[Call 📞] getAudioCallStream warning, using synthetic fallback:", mediaErr);
                    stream = createSilentMediaStream({ video: false });
                }

                setCallLocalStream(stream);

                dispatch(setCallPhase(CALL_PHASES.CALLING));

                /*
                 * Emit exact Phase 17.1 audited payload
                 */
                socket.emit("callUser", {
                    to: recipientPhone,
                    callType: "AUDIO",
                    chatId: chat?.id,
                });

            } catch (error) {
                if (stream) {
                    stopMediaStream(stream);
                }

                clearCallSession();
                dispatch(setCallError(getMediaErrorMessage(error)));
                dispatch(setCallPhase(CALL_PHASES.FAILED));

                setTimeout(() => {
                    dispatch(resetCall());
                }, 3500);
            }
        },
        [dispatch, phase, currentUser?.phone_number]
    );

    return {
        startAudioCall,
    };
};
