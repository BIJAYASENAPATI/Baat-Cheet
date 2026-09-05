import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import { getCallLocalStream } from "../webrtc/callSession";
import { setAudioTrackEnabled, setVideoTrackEnabled } from "../webrtc/media";
import { setMicEnabled, setCameraEnabled } from "../store/slices/callSlice";

export const useVideoCallControls = () => {
    const dispatch = useDispatch();
    const { call, isMicEnabled, isCameraEnabled } = useSelector(
        (state) => state.call
    );

    const toggleMic = useCallback(() => {
        const stream = getCallLocalStream();
        if (!stream) return;

        const nextEnabled = !isMicEnabled;
        setAudioTrackEnabled(stream, nextEnabled);
        dispatch(setMicEnabled(nextEnabled));

        const socket = getSocket();
        const targetNumber =
            call?.recipient?.phone_number ||
            call?.caller?.phone_number ||
            call?.otherParticipant?.phone_number ||
            call?.to ||
            call?.from;

        if (socket?.connected && targetNumber) {
            socket.emit("toggleMic", {
                to: targetNumber,
                callId: call?.callId || call?.id,
                micOn: nextEnabled,
            });
        }
    }, [call, dispatch, isMicEnabled]);

    const toggleCamera = useCallback(() => {
        const stream = getCallLocalStream();
        if (!stream) return;

        const nextEnabled = !isCameraEnabled;
        setVideoTrackEnabled(stream, nextEnabled);
        dispatch(setCameraEnabled(nextEnabled));

        const socket = getSocket();
        const targetNumber =
            call?.recipient?.phone_number ||
            call?.caller?.phone_number ||
            call?.otherParticipant?.phone_number ||
            call?.to ||
            call?.from;

        if (socket?.connected && targetNumber) {
            socket.emit("toggleCamera", {
                to: targetNumber,
                callId: call?.callId || call?.id,
                cameraOn: nextEnabled,
            });
        }
    }, [call, dispatch, isCameraEnabled]);

    return {
        isMicEnabled,
        isCameraEnabled,
        toggleMic,
        toggleCamera,
    };
};
