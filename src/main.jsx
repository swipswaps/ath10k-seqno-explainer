import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

class RenderErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: String(error) };
  }
  componentDidCatch(error, info) {
    console.error('[RenderErrorBoundary]', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '1.5rem', fontFamily: 'monospace' }}>
          <h2>Renderer fallback</h2>
          <p>A visualization error occurred (e.g. headless WebGL).</p>
          <pre>{this.state.message}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RenderErrorBoundary>
      <App />
    </RenderErrorBoundary>
  </React.StrictMode>
);
