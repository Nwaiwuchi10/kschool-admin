'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/layout/AdminLayout';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { lessonService } from '@/services/lesson.service';
import { subjectService } from '@/services/subject.service';
import { classService } from '@/services/class.service';
import { Subject, SchoolClass } from '@/types/curriculum.types';
import { useResponseModal } from '@/context/ModalContext';
import {
  doesSubjectMatchSelectedClasses,
  getFilteredOrderedSubjects,
} from '@/utils/subjectGrouping';
import {
  Plus,
  GripVertical,
  FileText,
  Loader2,
  BookOpen,
  GraduationCap,
  Filter,
  Mic,
  Image as ImageIcon,
  HelpCircle,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  ArrowUpDown,
} from 'lucide-react';

export default function LessonsPage() {
  const { showError } = useResponseModal();
  const [lessons, setLessons] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Drag-and-drop & reorder state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [orderSavedBanner, setOrderSavedBanner] = useState(false);
  const savedBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchFilters = async () => {
    try {
      const [subData, clsData] = await Promise.all([
        subjectService.getSubjects(),
        classService.getClasses(),
      ]);
      setSubjects(subData || []);
      setClasses(clsData || []);
    } catch (err) {
      console.warn('Could not load filters:', err);
    }
  };

  const fetchLessons = async () => {
    try {
      setIsLoading(true);
      const params: any = {};
      if (selectedSubject !== 'all') params.subjectId = selectedSubject;
      if (selectedClass !== 'all') params.classLevel = selectedClass;
      const data = await lessonService.getAllLessons(params);
      setLessons(data || []);
    } catch (err: any) {
      showError('Failed to Load', err?.message || 'Could not fetch lessons from backend.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFilters();
    return () => {
      if (savedBannerTimerRef.current) clearTimeout(savedBannerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    fetchLessons();
  }, [selectedSubject, selectedClass]);

  // Filter subjects cleanly by the selected class (flat row-by-row "Subject Name (Class)" list)
  const filteredSubjectOptions = useMemo(() => {
    const activeClasses = selectedClass !== 'all' ? [selectedClass] : [];
    return getFilteredOrderedSubjects(subjects, activeClasses, classes);
  }, [subjects, selectedClass, classes]);

  const handleClassChange = (nextClass: string) => {
    setSelectedClass(nextClass);
    if (nextClass !== 'all' && selectedSubject !== 'all') {
      const currentSub = subjects.find((s) => s._id === selectedSubject);
      if (!currentSub || !doesSubjectMatchSelectedClasses(currentSub, [nextClass])) {
        setSelectedSubject('all');
      }
    }
  };

  const persistLessonOrder = async (nextLessons: any[], previousLessons: any[]) => {
    const normalized = nextLessons.map((lesson, idx) => ({
      ...lesson,
      order: idx + 1,
    }));
    setLessons(normalized);
    setIsSavingOrder(true);
    setOrderSavedBanner(false);

    try {
      await lessonService.reorderLessons(normalized.map((l) => l._id));
      setOrderSavedBanner(true);
      if (savedBannerTimerRef.current) clearTimeout(savedBannerTimerRef.current);
      savedBannerTimerRef.current = setTimeout(() => {
        setOrderSavedBanner(false);
      }, 3000);
    } catch (err: any) {
      // Revert optimistic UI update if save fails
      setLessons(previousLessons);
      showError(
        'Failed to Save Order',
        err?.message || 'Could not save the new lesson arrangement. Please try again.',
      );
    } finally {
      setIsSavingOrder(false);
    }
  };

  const moveLesson = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= lessons.length ||
      toIndex >= lessons.length ||
      isSavingOrder
    ) {
      return;
    }

    const previousLessons = [...lessons];
    const updatedLessons = [...lessons];
    const [moved] = updatedLessons.splice(fromIndex, 1);
    updatedLessons.splice(toIndex, 0, moved);

    persistLessonOrder(updatedLessons, previousLessons);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // Ignore Safari/browser dataTransfer edge cases
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    e.preventDefault();
    const sourceIndex =
      draggedIndex !== null
        ? draggedIndex
        : Number.parseInt(e.dataTransfer.getData('text/plain'), 10);

    setDraggedIndex(null);
    setDragOverIndex(null);

    if (!Number.isNaN(sourceIndex) && sourceIndex !== targetIndex) {
      moveLesson(sourceIndex, targetIndex);
    }
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const totalLessons = lessons.length;
  const publishedCount = lessons.filter((l) => l.status === 'published').length;
  const draftCount = lessons.filter((l) => l.status === 'draft').length;

  return (
    <AdminLayout
      activeNav="Lessons"
      breadcrumbs={[{ label: 'Management', href: '/classes' }, { label: 'Lessons' }]}
    >
      <div className="space-y-6 max-w-6xl">
        {/* Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Curriculum Lessons
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Filter by class and subject, and drag lessons to set the exact order students see in the mobile app.
            </p>
          </div>

          <Link href="/lessons/new">
            <PrimaryButton className="gap-2">
              <Plus className="w-4 h-4" />
              <span>Create Lesson</span>
            </PrimaryButton>
          </Link>
        </div>

        {/* Status Metrics Cards */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-white border border-gray-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="text-2xl sm:text-3xl font-extrabold text-gray-900">{totalLessons}</div>
            <div className="text-xs font-semibold text-gray-500 mt-1">Total Lessons</div>
          </div>
          <div className="bg-white border border-gray-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600">
              {publishedCount}
            </div>
            <div className="text-xs font-semibold text-gray-500 mt-1">Published & Live</div>
          </div>
          <div className="bg-white border border-gray-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-600">{draftCount}</div>
            <div className="text-xs font-semibold text-gray-500 mt-1">Drafts in Progress</div>
          </div>
        </div>

        {/* Cascading Filter Controls: Select Class -> Subject lists subjects for that Class */}
        <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
            <Filter className="w-4 h-4 text-[#0D6D62]" />
            <span>Filter Lessons By:</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* 1. Class Filter (select class first) */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-600">Class:</label>
              <select
                value={selectedClass}
                onChange={(e) => handleClassChange(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold bg-gray-50 focus:outline-none focus:border-[#0D6D62] text-gray-800"
              >
                <option value="all">All Classes</option>
                {classes.map((cls) => (
                  <option key={cls._id} value={cls.name}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Subject Filter (automatically lists only subjects of the selected class) */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-600">Subject:</label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold bg-gray-50 focus:outline-none focus:border-[#0D6D62] text-gray-800 min-w-[210px]"
              >
                <option value="all">
                  {selectedClass === 'all'
                    ? 'All Subjects'
                    : filteredSubjectOptions.length > 0
                    ? `All ${selectedClass} Subjects (${filteredSubjectOptions.length})`
                    : `No subjects found for ${selectedClass}`}
                </option>
                {filteredSubjectOptions.map(({ subject, displayLabel }) => (
                  <option key={subject._id} value={subject._id}>
                    {displayLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Lessons List (Drag-and-Drop Reorderable) */}
        <div className="bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
                <span>All Lessons</span>
                {lessons.length > 1 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-[#0D6D62] text-[10px] font-bold">
                    <ArrowUpDown className="w-3 h-3" />
                    Drag to Reorder
                  </span>
                )}
              </h3>
              {lessons.length > 1 && (
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Drag any lesson row up or down (or click the arrows) to arrange the exact lesson sequence for students on the mobile app.
                </p>
              )}
            </div>

            <div className="flex items-center gap-3">
              {isSavingOrder && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving order...
                </span>
              )}
              {orderSavedBanner && !isSavingOrder && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Order saved • Synced to mobile app
                </span>
              )}
              <span className="text-xs text-gray-400 font-medium">{totalLessons} items loaded</span>
            </div>
          </div>

          {isLoading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#0D6D62]" />
            </div>
          ) : lessons.length === 0 ? (
            <div className="py-16 text-center text-xs text-gray-400 p-8">
              No lessons match the selected filters. Click &ldquo;Create Lesson&rdquo; to add one.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {lessons.map((lesson, index) => {
                const lessonSubjects =
                  Array.isArray(lesson.subjects) && lesson.subjects.length > 0
                    ? lesson.subjects
                    : lesson.subject
                    ? [lesson.subject]
                    : [];
                const lessonClasses =
                  Array.isArray(lesson.classes) && lesson.classes.length > 0
                    ? lesson.classes
                    : lesson.classLevel
                    ? [lesson.classLevel]
                    : [];

                const isDragging = draggedIndex === index;
                const isDropTarget = dragOverIndex === index && draggedIndex !== null && draggedIndex !== index;
                const dropIndicatorClass = isDropTarget
                  ? draggedIndex! > index
                    ? 'border-t-2 border-t-[#0D6D62] bg-[#E6F7F3]/50'
                    : 'border-b-2 border-b-[#0D6D62] bg-[#E6F7F3]/50'
                  : '';

                return (
                  <div
                    key={lesson._id}
                    draggable={!isSavingOrder}
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDrop={(e) => handleDrop(e, index)}
                    onDragEnd={handleDragEnd}
                    className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all group select-none ${
                      isDragging
                        ? 'opacity-50 bg-teal-50/40 scale-[0.995]'
                        : 'hover:bg-[#F9FBFA]'
                    } ${dropIndicatorClass}`}
                  >
                    <div className="flex items-start sm:items-center gap-3.5">
                      {/* Drag Handle + Position Number */}
                      <div
                        className="flex items-center gap-2 shrink-0 mt-1 sm:mt-0 cursor-grab active:cursor-grabbing"
                        title="Drag to rearrange lesson order"
                      >
                        <GripVertical className="w-4 h-4 text-gray-400 group-hover:text-[#0D6D62] transition-colors" />
                        <span className="w-7 h-7 rounded-lg bg-gray-100 group-hover:bg-teal-50 text-gray-600 group-hover:text-[#0D6D62] text-xs font-extrabold flex items-center justify-center border border-gray-200/80 transition-colors">
                          {index + 1}
                        </span>
                      </div>

                      <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0D6D62] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-gray-900">{lesson.title}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              lesson.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {lesson.status}
                          </span>
                        </div>

                        {/* Badges for Inter-related Subjects & Classes */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {lessonSubjects.length > 0 ? (
                            lessonSubjects.map((s: any, idx: number) => {
                              const sName = typeof s === 'string' ? s : s?.name || 'Subject';
                              return (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E6F7F3] text-[10px] font-bold text-[#0D6D62] border border-[#A6E6D8]"
                                >
                                  <BookOpen className="w-2.5 h-2.5" />
                                  <span>{sName}</span>
                                </span>
                              );
                            })
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 text-[10px] font-medium text-gray-500">
                              Standalone Lesson
                            </span>
                          )}

                          {lessonClasses.length > 0 &&
                            lessonClasses.map((cls: string, idx: number) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-[10px] font-bold text-purple-700 border border-purple-200"
                              >
                                <GraduationCap className="w-2.5 h-2.5" />
                                <span>{cls}</span>
                              </span>
                            ))}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                          <span>{lesson.readTime || 5} min read</span>
                          {lesson.voiceNoteUrl && (
                            <span className="inline-flex items-center gap-1 text-purple-600 font-medium">
                              <Mic className="w-3.5 h-3.5" /> Teacher Explanation
                            </span>
                          )}
                          {Array.isArray(lesson.images) && lesson.images.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                              <ImageIcon className="w-3.5 h-3.5" /> {lesson.images.length} Image
                              {lesson.images.length > 1 ? 's' : ''}
                            </span>
                          )}
                          {((Array.isArray(lesson.exercises) && lesson.exercises.length > 0) ||
                            lesson.quiz) && (
                            <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                              <HelpCircle className="w-3.5 h-3.5" />{' '}
                              {Array.isArray(lesson.exercises) && lesson.exercises.length > 1
                                ? `${lesson.exercises.length} Exercises Attached`
                                : 'Exercise Attached'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Reorder Up/Down Controls + Edit Button */}
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {lessons.length > 1 && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveLesson(index, index - 1)}
                            disabled={index === 0 || isSavingOrder}
                            title="Move lesson up"
                            className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:border-[#0D6D62] hover:text-[#0D6D62] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveLesson(index, index + 1)}
                            disabled={index === lessons.length - 1 || isSavingOrder}
                            title="Move lesson down"
                            className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:border-[#0D6D62] hover:text-[#0D6D62] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <Link
                        href={`/lessons/${lesson._id}/edit`}
                        draggable={false}
                        className="px-3.5 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:border-[#0D6D62] hover:text-[#0D6D62] transition-colors"
                      >
                        Edit
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
