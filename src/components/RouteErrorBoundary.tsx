import { Component } from 'react';
import type { ReactNode } from 'react';
import { ErrorMessage } from './ui/Feedback';
import { Button } from './ui/Button';

/** Module failures offer an explicit retry without automatically reloading the tab. */
export class RouteErrorBoundary extends Component<{resetKey: string; children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {return {failed: true};}
  componentDidUpdate(previous: Readonly<{resetKey: string; children: ReactNode}>) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({failed: false});
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <section className="panel"><h1>Не удалось открыть страницу</h1>
      <ErrorMessage>Проверьте соединение и обновите страницу, чтобы повторить загрузку.</ErrorMessage>
      <Button onClick={() => window.location.reload()}>Обновить страницу</Button>
    </section>;
  }
}
