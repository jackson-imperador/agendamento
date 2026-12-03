import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao sincronizar dados.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App ErrorBoundary caught error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Ocorreu uma instabilidade na conexão com o servidor. Toque abaixo para recarregar.';
      if (this.state.errorMessage.includes('Missing or insufficient permissions') || this.state.errorMessage.includes('PERMISSION_DENIED')) {
        friendlyMessage =
          'Permissão de acesso pendente na nuvem. Conecte sua conta Google autorizada ou recarregue o aplicativo.';
      }

      return (
        <div className="min-h-screen bg-[#0C0D0E] text-[#E3E2E3] flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#151719] border border-[#F59E0B]/30 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B] mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black text-[#F3F4F6]">Sincronização Interrompida</h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">{friendlyMessage}</p>
            <button
              onClick={this.handleReload}
              className="w-full py-2.5 px-4 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Recarregar Aplicativo</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
