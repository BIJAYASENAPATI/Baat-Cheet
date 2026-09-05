import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import { getCallLocalStream } from "../webrtc/callSession";
import { setAudioTrackEnabled } from "../webrtc/media";
import { setMicEnabled, setSpeakerEnabled } from "../store/slices/callSlice";

export const useAudioCallControls = () => {
    const dispatch = useDispatch();
    const { call, isMicEnabled, isSpeakerEnabled } = useSelector((state) => state.call);

    const toggleMic = useCallback(() => {
        const stream = getCallLocalStream();
        const nextEnabled = !isMicEnabled;
        if (stream) {
            setAudioTrackEnabled(stream, nextEnabled);
        }
        dispatch(setMicEnabled(nextEnabled));

        const socket = getSocket();
        const targetNumber =
            call?.recipient?.phone_number || call?.caller?.phone_number;

        if (socket?.connected && targetNumber) {
            socket.emit("toggleMic", {
                to: targetNumber,
                callId: call?.callId || call?.id,
                micOn: nextEnabled,
            });
        }
    }, [call, dispatch, isMicEnabled]);

    const toggleSpeaker = useCallback(() => {
        dispatch(setSpeakerEnabled(!isSpeakerEnabled));
    }, [dispatch, isSpeakerEnabled]);

    return {
        isMicEnabled,
        isSpeakerEnabled,
        toggleMic,
        toggleSpeaker,
    };
};
