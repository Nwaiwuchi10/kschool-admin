'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AdminLayout from '@/components/layout/AdminLayout';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { exerciseService, ExerciseQuestion } from '@/services/exercise.service';
import { classService } from '@/services/class.service';
import { subjectService } from '@/services/subject.service';
import { lessonService } from '@/services/lesson.service';
import { SchoolClass, Subject } from '@/types/curriculum.types';
import { normalizeClassName } from '@/utils/subjectGrouping';
import { aiGeneratorService } from '@/services/ai-generator.service';
import { useResponseModal } from '@/context/ModalContext';
import { FormulaToolbar } from '@/components/FormulaToolbar';
import { MathRenderer } from '@/components/MathRenderer';
import {
  ArrowLeft,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  FileQuestion,
  Sparkles,
  HelpCircle,
  Clock,
  Award,
} from 'lucide-react';

function CreateExerciseContent() {
  const router = useRouter();
  const { showSuccess, showError } = useResponseModal();

  // Metadata state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [subject, setSubject] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [topic, setTopic] = useState('');
  const [lesson, setLesson] = useState('');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [points, setPoints] = useState(10);
  const [estimatedMinutes, setEstimatedMinutes] = useState(15);

  // Dynamic dropdown lists
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [availableTopics, setAvailableTopics] = useState<string[]>([]);
  const [availableLessons, setAvailableLessons] = useState<Array<{ id: string; title: string }>>([]);
  const [isLoadingLessons, setIsLoadingLessons] = useState(false);

  // Questions state
  const [questions, setQuestions] = useState<ExerciseQuestion[]>([
    {
      questionText: '',
      options: ['', '', '', ''],
      correctOptionIndex: 0,
      hint: '',
      explanation: '',
    },
  ]);

  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiQuestionCount, setAiQuestionCount] = useState(5);

  // Load classes on mount
  useEffect(() => {
    async function fetchClasses() {
      try {
        const clsList = await classService.getClasses();
        setClasses(clsList || []);
        if (clsList && clsList.length > 0) {
          setClassLevel(clsList[0].name);
        }
      } catch (err) {
        console.warn('Failed to load classes for exercise:', err);
      }
    }
    fetchClasses();
  }, []);

  // Load subjects whenever classLevel changes
  useEffect(() => {
    let cancelled = false;
    async function fetchSubjects() {
      if (!classLevel) {
        setSubjects([]);
        setSelectedSubjectId('');
        setSubject('');
        setAvailableTopics([]);
        setTopic('');
        setAvailableLessons([]);
        setLesson('');
        return;
      }
      try {
        setSubjects([]);
        setSelectedSubjectId('');
        setSubject('');
        setAvailableTopics([]);
        setTopic('');
        setAvailableLessons([]);
        setLesson('');

        const subjs = await subjectService.getSubjects(classLevel);
        if (cancelled) return;

        const sortedSubjs = [...(subjs || [])].sort((a, b) =>
          (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })
        );
        setSubjects(sortedSubjs);

        if (sortedSubjs.length > 0) {
          const firstSub = sortedSubjs[0];
          setSelectedSubjectId(firstSub._id);
          setSubject(firstSub.name);
          const topList = firstSub.topics?.map((t) => t.title) || [];
          setAvailableTopics(topList);
          setTopic(topList[0] || '');
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Failed to load subjects for class:', err);
          setSubjects([]);
        }
      }
    }
    fetchSubjects();
    return () => {
      cancelled = true;
    };
  }, [classLevel]);

  // Load ONLY the lessons belonging to the selected class and subject
  useEffect(() => {
    let cancelled = false;
    async function fetchLessons() {
      if (!classLevel || !selectedSubjectId) {
        setAvailableLessons([]);
        setIsLoadingLessons(false);
        return;
      }

      const foundSubj = subjects.find((s) => s._id === selectedSubjectId);
      if (!foundSubj) {
        setAvailableLessons([]);
        setIsLoadingLessons(false);
        return;
      }

      try {
        setIsLoadingLessons(true);
        const [directLessonsRes, subjectDetailsRes] = await Promise.allSettled([
          lessonService.getAllLessons({ subjectId: foundSubj._id }),
          subjectService.getSubjectById(foundSubj._id),
        ]);
        if (cancelled) return;

        const normTargetClass = normalizeClassName(classLevel);
        const subjectClassList = Array.isArray(foundSubj.classes) && foundSubj.classes.length > 0
          ? foundSubj.classes
          : foundSubj.classLevel
          ? [foundSubj.classLevel]
          : [];
        const isMultiClassSubject = subjectClassList.length > 1;

        const mergedById = new Map<
          string,
          { id: string; title: string; order: number; createdAt: number }
        >();

        const addLessonCandidate = (l: any) => {
          if (!l || typeof l === 'string') return;
          const id = String(l._id || l.id || '').trim();
          const lessonTitle = String(l.title || '').trim();
          if (!id || !lessonTitle || /^[a-fA-F0-9]{24}$/.test(lessonTitle)) return;

          // If this subject is shared across multiple classes and the lesson specifies classes,
          // ensure the lesson actually matches the selected classLevel.
          if (isMultiClassSubject && Array.isArray(l.classes) && l.classes.length > 0) {
            const matchesSelectedClass = l.classes.some(
              (c: string) => normalizeClassName(c) === normTargetClass
            );
            if (!matchesSelectedClass) return;
          }

          const order =
            typeof l.order === 'number' && !Number.isNaN(l.order)
              ? l.order
              : Number.MAX_SAFE_INTEGER;
          const createdAt = l.createdAt ? new Date(l.createdAt).getTime() : 0;

          if (!mergedById.has(id)) {
            mergedById.set(id, { id, title: lessonTitle, order, createdAt });
          }
        };

        if (directLessonsRes.status === 'fulfilled' && Array.isArray(directLessonsRes.value)) {
          directLessonsRes.value.forEach(addLessonCandidate);
        }

        if (subjectDetailsRes.status === 'fulfilled' && subjectDetailsRes.value) {
          const fullSubj: any = subjectDetailsRes.value;
          if (Array.isArray(fullSubj.topics)) {
            fullSubj.topics.forEach((t: any) => {
              if (Array.isArray(t?.lessons)) {
                t.lessons.forEach(addLessonCandidate);
              }
            });
          }
        }

        const orderedLessons = Array.from(mergedById.values())
          .sort((a, b) => {
            if (a.order !== b.order) return a.order - b.order;
            if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
            return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
          })
          .map(({ id, title }) => ({ id, title }));

        setAvailableLessons(orderedLessons);
        // Reset selected lesson if it no longer belongs to the newly selected class/subject
        setLesson((prev) =>
          prev && orderedLessons.some((l) => l.title === prev || l.id === prev) ? prev : ''
        );
      } catch (err) {
        if (!cancelled) {
          console.warn('Failed to load lessons for exercise:', err);
          setAvailableLessons([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingLessons(false);
        }
      }
    }
    fetchLessons();
    return () => {
      cancelled = true;
    };
  }, [classLevel, selectedSubjectId, subjects]);

  // Update topics & reset lesson when subject changes
  const handleSubjectChange = (newSubjectId: string) => {
    setSelectedSubjectId(newSubjectId);
    setLesson('');
    const foundSubj = subjects.find((s) => s._id === newSubjectId);
    if (foundSubj) {
      setSubject(foundSubj.name);
      if (foundSubj.topics && foundSubj.topics.length > 0) {
        const topList = foundSubj.topics.map((t) => t.title);
        setAvailableTopics(topList);
        setTopic(topList[0] || '');
      } else {
        setAvailableTopics([]);
        setTopic('');
      }
    } else {
      setSubject('');
      setAvailableTopics([]);
      setTopic('');
    }
  };

  // Update topic
  const handleTopicChange = (newTopicTitle: string) => {
    setTopic(newTopicTitle);
  };

  // Add question
  const handleAddQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        questionText: '',
        options: ['', '', '', ''],
        correctOptionIndex: 0,
        hint: '',
        explanation: '',
      },
    ]);
    setActiveQuestionIndex(questions.length);
  };

  // Remove question
  const handleRemoveQuestion = (idx: number) => {
    if (questions.length <= 1) {
      showError('Cannot Remove', 'An exercise requires at least one question.');
      return;
    }
    const updated = questions.filter((_, i) => i !== idx);
    setQuestions(updated);
    if (activeQuestionIndex >= updated.length) {
      setActiveQuestionIndex(updated.length - 1);
    }
  };

  // Update active question text
  const handleQuestionTextChange = (text: string) => {
    setQuestions((prev) => {
      const updated = [...prev];
      updated[activeQuestionIndex] = {
        ...updated[activeQuestionIndex],
        questionText: text,
      };
      return updated;
    });
  };

  // Update option
  const handleOptionChange = (optionIndex: number, text: string) => {
    setQuestions((prev) => {
      const updated = [...prev];
      const cur = { ...updated[activeQuestionIndex] };
      const curOptions = [...cur.options];
      curOptions[optionIndex] = text;
      cur.options = curOptions;
      updated[activeQuestionIndex] = cur;
      return updated;
    });
  };

  // Add an option to the current question (up to 10 or whatever total)
  const handleAddOption = () => {
    setQuestions((prev) => {
      const updated = [...prev];
      const cur = { ...updated[activeQuestionIndex] };
      cur.options = [...cur.options, ''];
      updated[activeQuestionIndex] = cur;
      return updated;
    });
  };

  // Remove an option from the current question (minimum 2 options)
  const handleRemoveOption = (optionIndex: number) => {
    setQuestions((prev) => {
      const updated = [...prev];
      const cur = { ...updated[activeQuestionIndex] };
      if (cur.options.length <= 2) {
        showError('Minimum Options', 'A question must have at least 2 options (e.g. Yes / No).');
        return prev;
      }
      const newOptions = cur.options.filter((_, idx) => idx !== optionIndex);
      let newCorrectIndex = cur.correctOptionIndex;
      if (newCorrectIndex === optionIndex) {
        newCorrectIndex = 0;
      } else if (newCorrectIndex > optionIndex) {
        newCorrectIndex -= 1;
      }
      cur.options = newOptions;
      cur.correctOptionIndex = newCorrectIndex;
      updated[activeQuestionIndex] = cur;
      return updated;
    });
  };

  // Quick preset options: e.g. Yes/No, True/False, or standard 4 Options
  const handleSetPresetOptions = (preset: 'yes_no' | 'true_false' | 'standard_4') => {
    setQuestions((prev) => {
      const updated = [...prev];
      const cur = { ...updated[activeQuestionIndex] };
      if (preset === 'yes_no') {
        cur.options = ['Yes', 'No'];
      } else if (preset === 'true_false') {
        cur.options = ['True', 'False'];
      } else if (preset === 'standard_4') {
        cur.options = ['', '', '', ''];
      }
      cur.correctOptionIndex = 0;
      updated[activeQuestionIndex] = cur;
      return updated;
    });
  };

  // Set correct option
  const handleSetCorrectOption = (optionIndex: number) => {
    setQuestions((prev) => {
      const updated = [...prev];
      updated[activeQuestionIndex] = {
        ...updated[activeQuestionIndex],
        correctOptionIndex: optionIndex,
      };
      return updated;
    });
  };

  // Submit exercise form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      showError('Validation Error', 'Please enter an exercise title.');
      return;
    }

    if (!classLevel.trim()) {
      showError('Validation Error', 'Please select or enter the class level.');
      return;
    }

    if (!subject.trim()) {
      showError('Validation Error', 'Please select or enter the subject name.');
      return;
    }

    // Validate questions
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.questionText.trim()) {
        showError('Validation Error', `Question ${i + 1} is missing its question statement.`);
        setActiveQuestionIndex(i);
        return;
      }
      const validOptions = q.options.filter((o) => o.trim().length > 0);
      if (validOptions.length < 2) {
        showError('Validation Error', `Question ${i + 1} must have at least 2 answer choices.`);
        setActiveQuestionIndex(i);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await exerciseService.createExercise({
        title: title.trim(),
        description: description.trim(),
        classLevel: classLevel.trim(),
        subject: subject.trim(),
        topic: topic.trim(),
        lesson: lesson.trim(),
        status,
        points: Number(points) || 10,
        estimatedMinutes: Number(estimatedMinutes) || 15,
        questions,
      });

      showSuccess(
        'Exercise Created!',
        `"${title}" has been published and linked to ${subject}.`,
        () => router.push('/exercises'),
        'Back to Exercises'
      );
    } catch (err: any) {
      showError('Creation Failed', err?.message || 'Could not save exercise to database.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentQ = questions[activeQuestionIndex] || questions[0];

  return (
    <AdminLayout
      activeNav="Exercises"
      breadcrumbs={[
        { label: 'Management', href: '/classes' },
        { label: 'Exercises', href: '/exercises' },
        { label: 'New Exercise' },
      ]}
    >
      <div className="space-y-6 max-w-5xl">
        {/* Top Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/exercises"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            <span>Back to Exercises</span>
          </Link>
        </div>

        {/* Title Header */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Create Exercise & Practice Sheet
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Build interactive question sheets, homework tasks, and topic-specific student exercises.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Exercise Metadata */}
          <div className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-7 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <FileQuestion className="w-5 h-5 text-[#0D6D62]" />
              <span>Exercise Overview</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Exercise Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Algebra & Linear Equations Practice Sheet"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] focus:ring-1 focus:ring-[#0D6D62] bg-[#FAFAFA]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Target Class Level *
                </label>
                {classes.length > 0 ? (
                  <select
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c._id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. JSS 1"
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                    required
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Subject *
                </label>
                {subjects.length > 0 ? (
                  <select
                    value={selectedSubjectId}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. Mathematics"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                    required
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Topic (Optional)
                </label>
                {availableTopics.length > 0 ? (
                  <select
                    value={topic}
                    onChange={(e) => handleTopicChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-white"
                  >
                    <option value="">-- None / General --</option>
                    {availableTopics.map((t, idx) => (
                      <option key={idx} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. Algebraic Expressions"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Associated Lesson (Optional)
                  {subject && !isLoadingLessons && (
                    <span className="ml-1.5 text-[11px] font-semibold text-[#0D6D62]">
                      ({availableLessons.length} {availableLessons.length === 1 ? 'lesson' : 'lessons'})
                    </span>
                  )}
                </label>
                <select
                  value={lesson}
                  onChange={(e) => setLesson(e.target.value)}
                  disabled={isLoadingLessons}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-white cursor-pointer disabled:opacity-60"
                >
                  <option value="">
                    {isLoadingLessons
                      ? `Loading lessons for ${subject || 'selected subject'}...`
                      : availableLessons.length > 0
                      ? `-- Select Lesson for ${subject} (or Standalone) --`
                      : subject
                      ? `-- No lessons found for ${subject} (${classLevel}) --`
                      : '-- None / Standalone Exercise --'}
                  </option>
                  {availableLessons.map((l) => (
                    <option key={l.id} value={l.title}>
                      {l.title}
                    </option>
                  ))}
                  {/* Keep current custom lesson selected if not in availableLessons list and not an ObjectId */}
                  {lesson &&
                    !/^[a-fA-F0-9]{24}$/.test(lesson.trim()) &&
                    !availableLessons.some((l) => l.id === lesson || l.title === lesson) && (
                      <option value={lesson}>{lesson}</option>
                    )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Estimated Completion (Mins)
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="1"
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(parseInt(e.target.value, 10) || 15)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Points / Score Value
                </label>
                <div className="relative">
                  <Award className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="1"
                    value={points}
                    onChange={(e) => setPoints(parseInt(e.target.value, 10) || 10)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Instructions / Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Instructions for students taking this practice worksheet..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Questions Editor */}
          <div className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0D6D62]" />
                  <span>Exercise Questions ({questions.length})</span>
                </h3>
                <p className="text-xs text-gray-500">
                  Select a question number to edit its statement, formula, and options.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {/* AI Question Count Selector */}
                <select
                  value={aiQuestionCount}
                  onChange={(e) => setAiQuestionCount(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-xl border border-teal-200 text-xs font-bold text-[#0D6D62] bg-teal-50/70 focus:outline-none cursor-pointer"
                  title="Number of questions to generate with AI"
                >
                  <option value={3}>3 Questions</option>
                  <option value={5}>5 Questions</option>
                  <option value={8}>8 Questions</option>
                  <option value={10}>10 Questions</option>
                  <option value={15}>15 Questions</option>
                </select>

                {/* Optional AI Assistant Button */}
                <button
                  type="button"
                  onClick={async () => {
                    const targetTopicOrLesson = lesson || topic || title;
                    if (!targetTopicOrLesson || !targetTopicOrLesson.trim()) {
                      showError(
                        'Lesson / Topic Required',
                        'Please enter an Exercise Title, Topic, or select an Associated Lesson first before generating questions with AI.'
                      );
                      return;
                    }

                    try {
                      setIsGeneratingAi(true);

                      // If a lesson is selected, fetch full lesson content to ground the AI questions
                      let lessonContentContext = '';
                      const matchedLesson = availableLessons.find((l) => l.title === lesson || l.id === lesson);
                      if (matchedLesson && /^[a-fA-F0-9]{24}$/.test(matchedLesson.id)) {
                        try {
                          const fullLesson = await lessonService.getLessonById(matchedLesson.id);
                          if (fullLesson && fullLesson.content) {
                            lessonContentContext = fullLesson.content;
                          }
                        } catch {
                          // Continue with title context
                        }
                      }

                      const result = await aiGeneratorService.generateQuiz({
                        topicTitle: targetTopicOrLesson,
                        subjectName: subject,
                        classLevel,
                        lessonContent: lessonContentContext,
                        numberOfQuestions: aiQuestionCount,
                      });

                      if (result && Array.isArray(result.questions) && result.questions.length > 0) {
                        const mappedQuestions: ExerciseQuestion[] = result.questions.map((q) => ({
                          questionText: q.questionText,
                          options: q.options && q.options.length === 4 ? q.options : [q.options[0] || 'A', q.options[1] || 'B', q.options[2] || 'C', q.options[3] || 'D'],
                          correctOptionIndex: typeof q.correctOptionIndex === 'number' ? q.correctOptionIndex : 0,
                          hint: '',
                          explanation: q.explanation || '',
                        }));

                        setQuestions(mappedQuestions);
                        setActiveQuestionIndex(0);

                        if (!title || title.trim().length < 5) {
                          setTitle(result.title || `${targetTopicOrLesson} Practice Exercise`);
                        }

                        showSuccess(
                          'AI Questions Generated!',
                          `Successfully generated ${mappedQuestions.length} practice questions based on "${targetTopicOrLesson}". You can review, edit options, or add more questions.`
                        );
                      }
                    } catch (err: any) {
                      showError(
                        'AI Generation Notice',
                        err?.response?.data?.message || err?.message || 'Could not generate exercise questions with AI.'
                      );
                    } finally {
                      setIsGeneratingAi(false);
                    }
                  }}
                  disabled={isGeneratingAi}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isGeneratingAi ? 'Generating Questions...' : '✨ Generate with AI (Free)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E6F7F3] text-[#0D6D62] hover:bg-[#D2F4EB] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Question</span>
                </button>
              </div>
            </div>

            {/* Question Selector Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {questions.map((_, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setActiveQuestionIndex(i)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    activeQuestionIndex === i
                      ? 'bg-[#0D6D62] text-white shadow-xs'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  Q{i + 1}
                </button>
              ))}
            </div>

            {/* Formula Toolbar */}
            <FormulaToolbar
              onInsert={(snippet) =>
                handleQuestionTextChange(
                  currentQ.questionText ? currentQ.questionText + ' ' + snippet : snippet
                )
              }
            />

            {/* Current Question Statement */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700">
                  Question {activeQuestionIndex + 1} Statement *
                </label>
                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(activeQuestionIndex)}
                    className="text-red-500 hover:text-red-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Q{activeQuestionIndex + 1}</span>
                  </button>
                )}
              </div>

              <textarea
                rows={3}
                placeholder="Enter question statement or formula (e.g., Solve for x in $\frac{2x+6}{2} = 10$)..."
                value={currentQ.questionText}
                onChange={(e) => handleQuestionTextChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
              />

              {/* Math Preview if contains $ */}
              {currentQ.questionText.includes('$') && (
                <div className="p-3 bg-[#F8FAF9] border border-gray-100 rounded-xl text-xs text-gray-700">
                  <span className="font-bold text-gray-500 block mb-1">Live Formula Preview:</span>
                  <MathRenderer content={currentQ.questionText} />
                </div>
              )}
            </div>

            {/* Answer Options */}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-gray-700">
                    Answer Options ({currentQ.options.length} options)
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Click radio button to mark correct answer. Add or remove options as needed (minimum 2 options).
                  </p>
                </div>

                {/* Quick Presets */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold text-gray-400 mr-1">Presets:</span>
                  <button
                    type="button"
                    onClick={() => handleSetPresetOptions('yes_no')}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-teal-50 text-[#0D6D62] hover:bg-teal-100 transition-colors cursor-pointer"
                  >
                    Yes / No
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetPresetOptions('true_false')}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    True / False
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetPresetOptions('standard_4')}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
                  >
                    4 Options (A-D)
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, optIdx) => {
                  const isCorrect = currentQ.correctOptionIndex === optIdx;
                  return (
                    <div
                      key={optIdx}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                        isCorrect
                          ? 'border-[#0D6D62] bg-[#F2FAF8]'
                          : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSetCorrectOption(optIdx)}
                        className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                          isCorrect
                            ? 'text-[#0D6D62]'
                            : 'text-gray-300 hover:text-gray-400'
                        }`}
                        title={isCorrect ? 'Correct Answer' : 'Click to mark as correct'}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 fill-[#0D6D62] text-white" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <span className="shrink-0 text-xs font-bold text-gray-500 w-5">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>

                      <div className="flex-1 flex flex-col justify-center min-w-0">
                        <input
                          type="text"
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)} (e.g. Yes, No, or Answer text)`}
                          value={opt}
                          onChange={(e) => handleOptionChange(optIdx, e.target.value)}
                          className="w-full text-sm bg-transparent border-none focus:outline-none text-gray-900 leading-normal"
                        />
                        {/* Live math preview if option contains formula */}
                        {opt && (opt.includes('$') || opt.includes('\\(')) && (
                          <div className="mt-1 text-xs text-gray-600 bg-gray-50/80 px-2 py-0.5 rounded border border-gray-100 w-fit">
                            <MathRenderer content={opt} />
                          </div>
                        )}
                      </div>

                      {/* Remove Option Button (if more than 2 options) */}
                      {currentQ.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(optIdx)}
                          className="shrink-0 text-gray-300 hover:text-red-500 p-1.5 rounded-lg transition-colors cursor-pointer"
                          title="Remove this option"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Option Button */}
              <div className="flex items-center justify-start pt-1">
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-[#0D6D62] text-[#0D6D62] hover:bg-emerald-50 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Option ({String.fromCharCode(65 + currentQ.options.length)})</span>
                </button>
              </div>
            </div>

            {/* Hint & Explanation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Hint (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Remember to isolate x first"
                  value={currentQ.hint || ''}
                  onChange={(e) => {
                    setQuestions((prev) => {
                      const updated = [...prev];
                      updated[activeQuestionIndex] = {
                        ...updated[activeQuestionIndex],
                        hint: e.target.value,
                      };
                      return updated;
                    });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Explanation (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Multiplying both sides by 2 yields 2x + 6 = 20..."
                  value={currentQ.explanation || ''}
                  onChange={(e) => {
                    setQuestions((prev) => {
                      const updated = [...prev];
                      updated[activeQuestionIndex] = {
                        ...updated[activeQuestionIndex],
                        explanation: e.target.value,
                      };
                      return updated;
                    });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#0D6D62] bg-[#FAFAFA]"
                />
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              href="/exercises"
              className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-[#0D6D62] hover:bg-[#0A5A51] text-white text-xs sm:text-sm font-bold shadow-xs transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Publishing Exercise...' : 'Publish Exercise'}
            </button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}

export default function CreateExercisePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
          <div className="w-8 h-8 border-4 border-[#0D6D62] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <CreateExerciseContent />
    </Suspense>
  );
}
