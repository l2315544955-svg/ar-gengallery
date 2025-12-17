'use client';

import { useState, useEffect, useRef } from 'react';
import { GestureRecognizer, GestureRecognizerResult } from '@mediapipe/tasks-vision';
import { createGestureRecognizer } from '@/lib/mediapipe/gestureRecognizer';

export const useHandGestures = () => {
  const [gestures, setGestures] = useState<GestureRecognizerResult | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const animationFrameId = useRef<number | null>(null);

  useEffect(() => {
    const initRecognizer = async () => {
      try {
        recognizerRef.current = await createGestureRecognizer();
        console.log('Gesture recognizer initialized.');
        startWebcam();
      } catch (error) {
        console.error('Error initializing gesture recognizer:', error);
      }
    };

    initRecognizer();

    return () => {
      // Cleanup on component unmount
      recognizerRef.current?.close();
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, []);

  const startWebcam = () => {
    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    videoRef.current = video;

    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener('loadeddata', predictWebcam);
        }
      })
      .catch((err) => {
        console.error("Error accessing webcam:", err);
      });
  };

  const predictWebcam = () => {
    if (!videoRef.current || !recognizerRef.current) return;

    const video = videoRef.current;
    if (video.readyState < 2) {
      animationFrameId.current = requestAnimationFrame(predictWebcam);
      return;
    }

    const results = recognizerRef.current.recognizeForVideo(video, performance.now());
    if (results) {
      setGestures(results);
    }

    animationFrameId.current = requestAnimationFrame(predictWebcam);
  };

  return { gestures };
};
