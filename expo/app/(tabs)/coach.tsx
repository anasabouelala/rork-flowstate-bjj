import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { Send, Bot, User, Sparkles, Trash2, Brain } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import { Entrance, PressableScale, USE_NATIVE } from '@/components/motion';
import { Fonts } from '@/lib/typography';
import { ChatMessage } from '@/types';

// three dots that breathe in sequence while the coach "thinks"
function TypingDots() {
  const dots = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  useEffect(() => {
    const loops = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(d, { toValue: 1, duration: 320, useNativeDriver: USE_NATIVE }),
          Animated.timing(d, { toValue: 0, duration: 320, useNativeDriver: USE_NATIVE }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);
  return (
    <View style={styles.typingDots}>
      {dots.map((d, i) => (
        <Animated.View
          key={i}
          style={[
            styles.typingDot,
            {
              opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
              transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function CoachScreen() {
  const { chatHistory, addChatMessage, clearChatHistory, user } = useApp();
  const { t, rtl } = useLanguage();
  const router = useRouter();
  const [input, setInput] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);

  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
      };
      addChatMessage(userMessage);

      await new Promise((resolve) => setTimeout(resolve, 1500));

      const responses = [
        "Great question! The key to improving your guard retention is hip movement. Focus on creating angles and never letting your hips stay flat. When someone is passing, your first reaction should be to shrimp away and re-establish your frames. Remember, in jiu-jitsu, whoever controls the hips controls the fight.",
        "For your purple belt level, I recommend drilling specific chains of techniques rather than isolated moves. Create 'if-then' scenarios in your rolling. If they counter your sweep with base, immediately transition to a submission. This creates a game where you're always one step ahead.",
        "The triangle choke is all about angles. Most people make the mistake of pulling straight down on the head. Instead, cut a 30-degree angle, pull their head towards your hip, and squeeze your knees together. The finish comes from the angle, not the squeeze.",
        "Competition nerves are natural - even world champions feel them. The difference is how you channel that energy. Develop a pre-competition routine: visualization, breathing exercises, and physical warm-up. Focus on the process, not the outcome.",
        "Leg locks have revolutionized the modern game. At your level, you should understand the ashi garami positions - inside sankaku, 50/50, and outside ashi. More importantly, understand the defenses. A good leg locker knows both sides of the game.",
      ];

      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: responses[Math.floor(Math.random() * responses.length)],
        timestamp: new Date().toISOString(),
      };
      addChatMessage(assistantMessage);
    },
  });

  const handleSend = () => {
    if (!input.trim() || sendMessageMutation.isPending) return;

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    sendMessageMutation.mutate(input.trim());
    setInput('');
  };

  useEffect(() => {
    if (chatHistory.length > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [chatHistory]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={100}
    >
      <View style={[styles.header, rtl && styles.headerRtl]}>
        <View style={[styles.headerLeft, rtl && styles.headerLeftRtl]}>
          <View style={styles.botAvatar}>
            <Bot size={24} color={Colors.dark.accent} />
          </View>
          <View style={rtl ? styles.headerTextRtl : undefined}>
            <Text style={[styles.title, rtl && styles.textRtl]}>{t.coach.aiBlackBelt}</Text>
            <Text style={[styles.subtitle, rtl && styles.textRtl]}>{t.coach.yourPersonalCoach}</Text>
          </View>
        </View>
        <View style={[styles.headerActions, rtl && styles.headerActionsRtl]}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push('/quiz')}
          >
            <Brain size={20} color={Colors.dark.accentPurple} />
          </TouchableOpacity>
          {chatHistory.length > 0 && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={clearChatHistory}
            >
              <Trash2 size={20} color={Colors.dark.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
      >
        {chatHistory.length === 0 ? (
          <View style={styles.welcomeContainer}>
            <Entrance from="scale">
              <View style={styles.welcomeIcon}>
                <Sparkles size={32} color={Colors.dark.accent} />
              </View>
            </Entrance>
            <Text style={styles.welcomeTitle}>{t.coach.askYourCoach}</Text>
            <Text style={styles.welcomeText}>
              {t.coach.getExpertAdvice}
            </Text>

            <View style={styles.suggestionsContainer}>
              <Text style={[styles.suggestionsTitle, rtl && styles.textRtl]}>{t.coach.tryAsking}</Text>
              {t.suggestedQuestions.map((question, index) => (
                <Entrance key={index} index={index + 1}>
                  <PressableScale
                    scaleTo={0.97}
                    style={styles.suggestionButton}
                    onPress={() => {
                      setInput(question);
                    }}
                  >
                    <Text style={[styles.suggestionText, rtl && styles.textRtl]}>{question}</Text>
                  </PressableScale>
                </Entrance>
              ))}
            </View>

            <Entrance index={5}>
              <PressableScale
                style={styles.quizButton}
                onPress={() => router.push('/quiz')}
              >
                <Brain size={20} color={Colors.dark.accentPurple} />
                <Text style={styles.quizButtonText}>{t.coach.takeKnowledgeQuiz}</Text>
              </PressableScale>
            </Entrance>
          </View>
        ) : (
          <>
            {chatHistory.map((message) => (
              <Entrance
                key={message.id}
                from={message.role === 'user' ? 'right' : 'left'}
                distance={18}
              >
              <View
                style={[
                  styles.messageRow,
                  message.role === 'user'
                    ? (rtl ? styles.assistantRow : styles.userRow)
                    : (rtl ? styles.userRow : styles.assistantRow),
                ]}
              >
                {message.role === 'assistant' && (
                  <View style={styles.messageAvatar}>
                    <Bot size={16} color={Colors.dark.accent} />
                  </View>
                )}
                <View
                  style={[
                    styles.messageBubble,
                    message.role === 'user' ? styles.userBubble : styles.assistantBubble,
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      message.role === 'user' ? styles.userText : styles.assistantText,
                      rtl && styles.textRtl,
                    ]}
                  >
                    {message.content}
                  </Text>
                </View>
                {message.role === 'user' && (
                  <View style={[styles.messageAvatar, styles.userAvatar]}>
                    <User size={16} color={Colors.dark.onAccent} />
                  </View>
                )}
              </View>
              </Entrance>
            ))}
            {sendMessageMutation.isPending && (
              <Entrance from="left" distance={18}>
                <View style={[styles.messageRow, rtl ? styles.userRow : styles.assistantRow]}>
                  <View style={styles.messageAvatar}>
                    <Bot size={16} color={Colors.dark.accent} />
                  </View>
                  <View style={[styles.messageBubble, styles.assistantBubble, styles.typingBubble]}>
                    <TypingDots />
                    <Text style={styles.typingText}>{t.coach.thinking}</Text>
                  </View>
                </View>
              </Entrance>
            )}
          </>
        )}
      </ScrollView>

      <View style={styles.inputContainer}>
        <View style={[styles.inputWrapper, rtl && styles.inputWrapperRtl]}>
          <TextInput
            style={[styles.input, rtl && styles.inputRtl]}
            placeholder={t.coach.askAnything}
            placeholderTextColor={Colors.dark.textMuted}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={500}
            textAlign={rtl ? 'right' : 'left'}
          />
          <PressableScale
            style={[
              styles.sendButton,
              (!input.trim() || sendMessageMutation.isPending) && styles.sendButtonDisabled,
            ]}
            onPress={handleSend}
            disabled={!input.trim() || sendMessageMutation.isPending}
          >
            <Send size={18} color={input.trim() ? Colors.dark.background : Colors.dark.textMuted} />
          </PressableScale>
        </View>
        <Text style={styles.apiNote}>{t.coach.apiNote}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.cardBorder,
  },
  headerRtl: {
    flexDirection: 'row-reverse',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerLeftRtl: {
    flexDirection: 'row-reverse',
  },
  headerTextRtl: {
    alignItems: 'flex-end',
  },
  botAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: `${Colors.dark.accent}20`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.dark.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
  },
  textRtl: {
    textAlign: 'right',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerActionsRtl: {
    flexDirection: 'row-reverse',
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 20,
  },
  welcomeContainer: {
    alignItems: 'center',
    paddingTop: 40,
    paddingHorizontal: 20,
  },
  welcomeIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: `${Colors.dark.accent}15`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    marginBottom: 8,
  },
  welcomeText: {
    fontSize: 15,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  suggestionsContainer: {
    width: '100%',
    gap: 10,
  },
  suggestionsTitle: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.dark.textMuted,
    marginBottom: 4,
  },
  suggestionButton: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  suggestionText: {
    fontSize: 14,
    color: Colors.dark.text,
  },
  quizButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: `${Colors.dark.accentPurple}20`,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginTop: 24,
    borderWidth: 1,
    borderColor: `${Colors.dark.accentPurple}40`,
  },
  quizButtonText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.dark.accentPurple,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    gap: 8,
  },
  userRow: {
    justifyContent: 'flex-end',
  },
  assistantRow: {
    justifyContent: 'flex-start',
  },
  messageAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: `${Colors.dark.accent}20`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatar: {
    backgroundColor: Colors.dark.accent,
  },
  messageBubble: {
    maxWidth: '75%',
    borderRadius: 18,
    padding: 14,
  },
  userBubble: {
    backgroundColor: Colors.dark.accent,
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: Colors.dark.surface,
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  userText: {
    color: Colors.dark.onAccent,
  },
  assistantText: {
    color: Colors.dark.text,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  typingText: {
    fontSize: 14,
    color: Colors.dark.textMuted,
    fontStyle: 'italic',
  },
  typingDots: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 16,
    paddingBottom: 2,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.dark.accent,
  },
  inputContainer: {
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.cardBorder,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Colors.dark.surface,
    borderRadius: 24,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
  },
  inputWrapperRtl: {
    flexDirection: 'row-reverse',
    paddingLeft: 6,
    paddingRight: 18,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.dark.text,
    maxHeight: 100,
    paddingVertical: 8,
  },
  inputRtl: {
    textAlign: 'right',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: Colors.dark.surfaceLight,
  },
  apiNote: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    marginTop: 8,
  },
});
