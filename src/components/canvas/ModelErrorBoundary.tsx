'use client'

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Text } from '@react-three/drei';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(_: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in 3D model:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <Text
          color="red"
          fontSize={0.2}
          maxWidth={2}
          lineHeight={1}
          letterSpacing={0.02}
          textAlign="center"
          anchorX="center"
          anchorY="middle"
        >
          Invalid or Corrupt Model File
        </Text>
      );
    }

    return this.props.children;
  }
}

export default ModelErrorBoundary;

