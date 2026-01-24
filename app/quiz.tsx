import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { X, Brain, CheckCircle, XCircle, ArrowRight, RotateCcw } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Colors from '@/constants/colors';
import { useApp } from '@/context/AppContext';
import { useLanguage } from '@/context/LanguageContext';
import { QuizQuestion, BeltRank } from '@/types';

const quizQuestionsByBelt: Record<BeltRank, QuizQuestion[]> = {
  white: [
    {
      id: '1',
      question: 'What is the primary purpose of the closed guard?',
      options: ['To score points', 'To control and attack your opponent', 'To rest during a match', 'To transition to standing'],
      correctAnswer: 1,
      explanation: 'Closed guard is a fundamental control position that allows you to break posture and set up various attacks.',
    },
    {
      id: '2',
      question: 'What is "posture" in BJJ?',
      options: ['Standing up straight', 'Your spine alignment when in guard', 'A type of submission', 'A scoring criteria'],
      correctAnswer: 1,
      explanation: 'Posture refers to keeping your spine aligned and head up when inside someone\'s guard to prevent attacks.',
    },
    {
      id: '3',
      question: 'What does "hip escape" or "shrimp" help you accomplish?',
      options: ['Submit your opponent', 'Create space to escape or reguard', 'Score points', 'Pass guard'],
      correctAnswer: 1,
      explanation: 'Hip escapes are fundamental movements for creating space, escaping bad positions, and recovering guard.',
    },
    {
      id: '4',
      question: 'When someone has mount on you, what is your first priority?',
      options: ['Go for a submission', 'Protect your arms and neck', 'Try to stand up immediately', 'Attack their legs'],
      correctAnswer: 1,
      explanation: 'Defense first - protecting your arms and neck prevents submissions while you work your escape.',
    },
    {
      id: '5',
      question: 'What is the purpose of "breaking grips" in BJJ?',
      options: ['To show dominance', 'To prevent your opponent from controlling you', 'To score points', 'To rest'],
      correctAnswer: 1,
      explanation: 'Grip breaking is essential for preventing your opponent from executing their game plan and maintaining your own safety.',
    },
  ],
  blue: [
    {
      id: '1',
      question: 'What is the key principle of the "knee slice" pass?',
      options: ['Speed over control', 'Hip pressure and angle', 'Upper body strength', 'Leg flexibility'],
      correctAnswer: 1,
      explanation: 'The knee slice pass relies on hip pressure driving through while maintaining the correct angle to clear the legs.',
    },
    {
      id: '2',
      question: 'In a triangle choke, what angle should you create?',
      options: ['0 degrees (straight on)', '30-45 degrees to the side', '90 degrees perpendicular', '180 degrees'],
      correctAnswer: 1,
      explanation: 'Cutting a 30-45 degree angle increases the effectiveness of the choke by properly aligning the squeeze.',
    },
    {
      id: '3',
      question: 'What is the purpose of "inside control" in guard passing?',
      options: ['To look stylish', 'To prevent guard retention and enable passing', 'To score points faster', 'To rest'],
      correctAnswer: 1,
      explanation: 'Inside control (having your arms/legs inside their guard) is crucial for nullifying guard attacks and facilitating passes.',
    },
    {
      id: '4',
      question: 'When playing half guard bottom, what is your primary frame?',
      options: ['Both hands on their chest', 'Knee shield and underhook battle', 'Grabbing their collar', 'Pushing their head'],
      correctAnswer: 1,
      explanation: 'The knee shield creates space while fighting for the underhook is essential for sweeping or recovering full guard.',
    },
    {
      id: '5',
      question: 'What is "off-balancing" (kuzushi) essential for?',
      options: ['Looking cool', 'Setting up sweeps and submissions', 'Resting', 'Defending only'],
      correctAnswer: 1,
      explanation: 'Kuzushi is the principle of breaking balance, which is necessary before executing any sweep or throw.',
    },
  ],
  purple: [
    {
      id: '1',
      question: 'What distinguishes the "berimbolo" from a standard back take?',
      options: ['It uses more strength', 'It inverts under the opponent to spin to their back', 'It only works in Gi', 'It requires standing'],
      correctAnswer: 1,
      explanation: 'The berimbolo involves inverting and spinning underneath your opponent to take the back, often from De La Riva guard.',
    },
    {
      id: '2',
      question: 'In leg lock systems, what is "inside sankaku"?',
      options: ['A choke variation', 'A triangle configuration on the legs for heel hooks', 'A guard position', 'A takedown'],
      correctAnswer: 1,
      explanation: 'Inside sankaku (or 411/saddle) is a powerful leg entanglement that exposes the heel for devastating attacks.',
    },
    {
      id: '3',
      question: 'What is the concept of "chain wrestling" in BJJ?',
      options: ['Using chains as weapons', 'Linking techniques in continuous combinations', 'A warm-up drill', 'A type of submission'],
      correctAnswer: 1,
      explanation: 'Chain wrestling means flowing between techniques based on opponent reactions, creating a continuous attack system.',
    },
    {
      id: '4',
      question: 'When playing De La Riva guard, what is the primary control point?',
      options: ['Their collar', 'Hook behind their knee + sleeve/ankle grip', 'Their belt', 'Their shoulder'],
      correctAnswer: 1,
      explanation: 'The DLR hook behind the knee combined with sleeve or ankle control creates the foundation for sweeps and back takes.',
    },
    {
      id: '5',
      question: 'What makes the "body lock" pass effective against modern guards?',
      options: ['It uses pure strength', 'It nullifies leg frames and creates constant pressure', 'It scores more points', 'It\'s faster'],
      correctAnswer: 1,
      explanation: 'The body lock bypasses leg frames entirely and creates smashing pressure that is difficult to escape.',
    },
  ],
  brown: [
    {
      id: '1',
      question: 'What is "floating" in the context of guard passing?',
      options: ['Not touching the ground', 'Light pressure that allows quick direction changes', 'A submission setup', 'A takedown type'],
      correctAnswer: 1,
      explanation: 'Floating involves maintaining light, mobile pressure that allows you to react and redirect based on guard retention attempts.',
    },
    {
      id: '2',
      question: 'In competition strategy, what is "grip fighting meta"?',
      options: ['Fighting over grips for position control and game implementation', 'A video game', 'A strength exercise', 'A warm-up routine'],
      correctAnswer: 0,
      explanation: 'Grip fighting meta refers to the strategic battle for grips that determines who can implement their game plan.',
    },
    {
      id: '3',
      question: 'What principle makes the "truck" position so dangerous?',
      options: ['It looks scary', 'Complete control of the spine with multiple attack options', 'It uses strength', 'It\'s a guard'],
      correctAnswer: 1,
      explanation: 'The truck provides complete spinal control (crotch ripper/twister hook) with access to back, calf slicers, and twister.',
    },
    {
      id: '4',
      question: 'What is "mirroring" in guard retention?',
      options: ['Looking at yourself', 'Matching your hip/shoulder position to your opponent\'s movement', 'A reflection drill', 'Standing up'],
      correctAnswer: 1,
      explanation: 'Mirroring means keeping your hips and frames aligned with the passer\'s direction of movement for effective retention.',
    },
    {
      id: '5',
      question: 'What makes wrist locks effective in high-level competition?',
      options: ['They\'re stronger', 'Unexpected application during common grip exchanges', 'They score more', 'They\'re faster'],
      correctAnswer: 1,
      explanation: 'Wrist locks catch opponents during normal grip fighting when they\'re not expecting a submission attempt.',
    },
  ],
  black: [
    {
      id: '1',
      question: 'What is the strategic concept of "false" attacks?',
      options: ['Illegal techniques', 'Attacks designed to elicit a specific defensive response for your real attack', 'Weak attacks', 'Training attacks'],
      correctAnswer: 1,
      explanation: 'False attacks are strategic feints that bait predictable defensive reactions, opening opportunities for your actual attack.',
    },
    {
      id: '2',
      question: 'In systems-based BJJ, what does "position over submission" mean at elite levels?',
      options: ['Never submit', 'Maintaining dominant positions creates more submission opportunities than hunting', 'Positions score more', 'A warm-up'],
      correctAnswer: 1,
      explanation: 'At elite levels, patient positional dominance creates more cumulative openings than aggressive submission hunting.',
    },
    {
      id: '3',
      question: 'What is "game theory" application in BJJ competition?',
      options: ['Playing video games', 'Mathematical analysis of optimal strategies against opponent tendencies', 'A training method', 'A position'],
      correctAnswer: 1,
      explanation: 'Game theory in BJJ involves analyzing opponent patterns and meta-trends to make optimal strategic choices.',
    },
    {
      id: '4',
      question: 'What distinguishes "micro-adjustments" at the elite level?',
      options: ['Small movements', 'Precise angle, pressure, and timing variations that make techniques higher percentage', 'Warm-up drills', 'Strength work'],
      correctAnswer: 1,
      explanation: 'Micro-adjustments are the subtle refinements in angle, weight distribution, and timing that separate elite execution.',
    },
    {
      id: '5',
      question: 'What is "reverse engineering" in competition preparation?',
      options: ['Breaking things', 'Analyzing opponent footage to identify patterns and develop specific counters', 'A submission', 'A drill'],
      correctAnswer: 1,
      explanation: 'Reverse engineering means studying an opponent\'s game to understand their systems and prepare specific counters.',
    },
  ],
};

export default function QuizScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();
  const { t, rtl } = useLanguage();

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [score, setScore] = useState(0);
  const [quizComplete, setQuizComplete] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(1));

  useEffect(() => {
    const beltQuestions = quizQuestionsByBelt[user.beltRank];
    const shuffled = [...beltQuestions].sort(() => Math.random() - 0.5).slice(0, 5);
    setQuestions(shuffled);
  }, [user.beltRank]);

  const handleAnswer = (index: number) => {
    if (showResult) return;

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    setSelectedAnswer(index);
    setShowResult(true);

    if (index === questions[currentQuestion].correctAnswer) {
      setScore((prev) => prev + 1);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } else {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    }
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();

      setTimeout(() => {
        setCurrentQuestion((prev) => prev + 1);
        setSelectedAnswer(null);
        setShowResult(false);
      }, 150);
    } else {
      setQuizComplete(true);
    }
  };

  const handleRestart = () => {
    const beltQuestions = quizQuestionsByBelt[user.beltRank];
    const shuffled = [...beltQuestions].sort(() => Math.random() - 0.5).slice(0, 5);
    setQuestions(shuffled);
    setCurrentQuestion(0);
    setSelectedAnswer(null);
    setShowResult(false);
    setScore(0);
    setQuizComplete(false);
  };

  const getScoreMessage = () => {
    const percentage = (score / questions.length) * 100;
    if (percentage === 100) return "Perfect! You're a true scholar of the art! 🏆";
    if (percentage >= 80) return "Excellent! Your knowledge is sharp! 🥇";
    if (percentage >= 60) return "Good job! Keep studying the details. 📚";
    if (percentage >= 40) return "Not bad, but there's room to grow. 💪";
    return "Time to hit the mats and study more! 🥋";
  };

  if (questions.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Text style={styles.loadingText}>{t.common.loading}</Text>
      </View>
    );
  }

  if (quizComplete) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={[styles.header, rtl && styles.headerRtl]}>
          <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
            <X size={22} color={Colors.dark.text} />
          </TouchableOpacity>
          <Text style={styles.title}>{t.quiz.quizComplete}</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.completeContainer}>
          <LinearGradient
            colors={[`${Colors.dark.accent}30`, `${Colors.dark.accentPurple}20`]}
            style={styles.scoreCircle}
          >
            <Text style={styles.scoreNumber}>{score}/{questions.length}</Text>
            <Text style={styles.scoreLabel}>{t.quiz.yourScore}</Text>
          </LinearGradient>

          <Text style={styles.scoreMessage}>{getScoreMessage()}</Text>

          <View style={[styles.completeActions, rtl && styles.completeActionsRtl]}>
            <TouchableOpacity style={styles.restartButton} onPress={handleRestart}>
              <RotateCcw size={20} color={Colors.dark.accent} />
              <Text style={styles.restartText}>{t.quiz.tryAgain}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.doneButton} onPress={() => router.back()}>
              <Text style={styles.doneText}>{t.quiz.backToCoach}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const question = questions[currentQuestion];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.header, rtl && styles.headerRtl]}>
        <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
          <X size={22} color={Colors.dark.text} />
        </TouchableOpacity>
        <View style={[styles.progressContainer, rtl && styles.progressContainerRtl]}>
          <Brain size={18} color={Colors.dark.accentPurple} />
          <Text style={styles.progressText}>
            {currentQuestion + 1} {t.quiz.of} {questions.length}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.progressBar}>
        <View
          style={[
            styles.progressFill,
            { width: `${((currentQuestion + 1) / questions.length) * 100}%` },
          ]}
        />
      </View>

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <Text style={[styles.beltLabel, rtl && styles.textRtl]}>
          {user.beltRank.charAt(0).toUpperCase() + user.beltRank.slice(1)} Belt Level
        </Text>
        <Text style={[styles.question, rtl && styles.textRtl]}>{question.question}</Text>

        <View style={styles.options}>
          {question.options.map((option, index) => {
            const isSelected = selectedAnswer === index;
            const isCorrect = index === question.correctAnswer;
            const showCorrect = showResult && isCorrect;
            const showWrong = showResult && isSelected && !isCorrect;

            return (
              <TouchableOpacity
                key={index}
                style={[
                  styles.optionButton,
                  showCorrect && styles.optionCorrect,
                  showWrong && styles.optionWrong,
                  isSelected && !showResult && styles.optionSelected,
                  rtl && styles.optionButtonRtl,
                ]}
                onPress={() => handleAnswer(index)}
                disabled={showResult}
              >
                <Text
                  style={[
                    styles.optionText,
                    showCorrect && styles.optionTextCorrect,
                    showWrong && styles.optionTextWrong,
                    rtl && styles.textRtl,
                  ]}
                >
                  {option}
                </Text>
                {showCorrect && <CheckCircle size={20} color={Colors.dark.success} />}
                {showWrong && <XCircle size={20} color={Colors.dark.error} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {showResult && question.explanation && (
          <View style={[styles.explanationBox, rtl && styles.explanationBoxRtl]}>
            <Text style={[styles.explanationTitle, rtl && styles.textRtl]}>
              {selectedAnswer === question.correctAnswer ? '✓ Correct!' : '✗ Not quite'}
            </Text>
            <Text style={[styles.explanationText, rtl && styles.textRtl]}>{question.explanation}</Text>
          </View>
        )}

        {showResult && (
          <TouchableOpacity style={[styles.nextButton, rtl && styles.nextButtonRtl]} onPress={handleNext}>
            <Text style={styles.nextText}>
              {currentQuestion < questions.length - 1 ? t.quiz.next : t.quiz.finish}
            </Text>
            <ArrowRight size={20} color={Colors.dark.background} style={rtl ? { transform: [{ rotate: '180deg' }] } : undefined} />
          </TouchableOpacity>
        )}
      </Animated.View>
    </View>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerRtl: {
    flexDirection: 'row-reverse',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.dark.text,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressContainerRtl: {
    flexDirection: 'row-reverse',
  },
  progressText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.dark.text,
  },
  progressBar: {
    height: 4,
    backgroundColor: Colors.dark.surface,
    marginHorizontal: 16,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.dark.accentPurple,
    borderRadius: 2,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  beltLabel: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.dark.accentPurple,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  textRtl: {
    textAlign: 'right',
  },
  question: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    lineHeight: 30,
    marginBottom: 28,
  },
  options: {
    gap: 12,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    padding: 18,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionButtonRtl: {
    flexDirection: 'row-reverse',
  },
  optionSelected: {
    borderColor: Colors.dark.accent,
    backgroundColor: `${Colors.dark.accent}10`,
  },
  optionCorrect: {
    borderColor: Colors.dark.success,
    backgroundColor: `${Colors.dark.success}15`,
  },
  optionWrong: {
    borderColor: Colors.dark.error,
    backgroundColor: `${Colors.dark.error}15`,
  },
  optionText: {
    fontSize: 15,
    color: Colors.dark.text,
    flex: 1,
    marginRight: 12,
  },
  optionTextCorrect: {
    color: Colors.dark.success,
    fontWeight: '600' as const,
  },
  optionTextWrong: {
    color: Colors.dark.error,
  },
  explanationBox: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    padding: 16,
    marginTop: 20,
    borderLeftWidth: 4,
    borderLeftColor: Colors.dark.accent,
  },
  explanationBoxRtl: {
    borderLeftWidth: 0,
    borderRightWidth: 4,
    borderRightColor: Colors.dark.accent,
  },
  explanationTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.dark.text,
    marginBottom: 8,
  },
  explanationText: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    lineHeight: 20,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.dark.accent,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 24,
  },
  nextButtonRtl: {
    flexDirection: 'row-reverse',
  },
  nextText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.dark.background,
  },
  loadingText: {
    fontSize: 16,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    marginTop: 100,
  },
  completeContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  scoreCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  scoreNumber: {
    fontSize: 48,
    fontWeight: '800' as const,
    color: Colors.dark.text,
  },
  scoreLabel: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    marginTop: 4,
  },
  scoreMessage: {
    fontSize: 18,
    fontWeight: '600' as const,
    color: Colors.dark.text,
    textAlign: 'center',
    marginBottom: 40,
  },
  completeActions: {
    flexDirection: 'row',
    gap: 16,
  },
  completeActionsRtl: {
    flexDirection: 'row-reverse',
  },
  restartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.accent,
  },
  restartText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.dark.accent,
  },
  doneButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: Colors.dark.accent,
  },
  doneText: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.dark.background,
  },
});
