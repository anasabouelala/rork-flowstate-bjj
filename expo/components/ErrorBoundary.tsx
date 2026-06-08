import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import Colors from '@/constants/colors';

interface Props {
  children: React.ReactNode;
  label?: string;
}
interface State {
  error: Error | null;
  componentStack: string | null;
}

/**
 * Catches render/lifecycle errors in its subtree so a single broken screen
 * shows the actual error (and logs it to Metro) instead of closing the app.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, componentStack: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string }) {
    // Surfaces in the Metro terminal logs.
    console.log(
      `\n💥 [ErrorBoundary${this.props.label ? ` · ${this.props.label}` : ''}] ${error?.message}\n` +
        `${error?.stack ?? ''}\n${info?.componentStack ?? ''}\n`,
    );
    this.setState({ componentStack: info?.componentStack ?? null });
  }

  reset = () => this.setState({ error: null, componentStack: null });

  render() {
    const { error, componentStack } = this.state;
    if (!error) return this.props.children;

    return (
      <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
        <Text style={styles.title}>⚠️ This screen hit an error</Text>
        <Text style={styles.subtitle}>
          Screenshot this and send it over — it tells us exactly what to fix.
        </Text>
        <Text style={styles.msg}>{error.message}</Text>
        {error.stack ? <Text style={styles.stack}>{error.stack}</Text> : null}
        {componentStack ? (
          <Text style={styles.stack}>{componentStack}</Text>
        ) : null}
        <TouchableOpacity style={styles.btn} onPress={this.reset} activeOpacity={0.85}>
          <Text style={styles.btnText}>Try again</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    padding: 22,
    paddingTop: 70,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.dark.error,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    marginBottom: 6,
  },
  msg: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.dark.text,
    backgroundColor: `${Colors.dark.error}15`,
    borderRadius: 10,
    padding: 12,
  },
  stack: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    fontFamily: 'monospace',
  },
  btn: {
    marginTop: 16,
    backgroundColor: Colors.dark.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.dark.background,
  },
});
