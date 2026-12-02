import { useMemo, useState } from 'react';
import { ScrollView, View, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text, TextInput } from '@/components/ui/Text';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/QueryState';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { FormField } from '@/components/ui/FormField';
import {
  createCourse,
  getAdminCourses,
  getInstructors,
  setCourseStatus,
  type AdminCourse,
} from '@/lib/api';
import { titleCase } from '@/lib/grade';
import { useAsync } from '@/hooks/useAsync';

const PALETTE = ['#1d4ed8', '#7c3aed', '#0891b2', '#059669', '#d97706', '#dc2626'];

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card size="quarter" tone={accent ? 'accent' : 'default'}>
      <View style={{ minHeight: 80 }} className="justify-center gap-0.5">
        <Text variant="label" color="muted">{label}</Text>
        <Text variant="heading" weight="bold" className={accent ? 'text-blue-700 dark:text-blue-400' : ''}>
          {value}
        </Text>
      </View>
    </Card>
  );
}

export default function CoursesPage() {
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');

  const courses = useAsync(() => getAdminCourses(), []);
  const instructors = useAsync(() => getInstructors(), []);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (courses.data ?? []).filter(
      (course) =>
        !term ||
        course.code.toLowerCase().includes(term) ||
        course.title.toLowerCase().includes(term)
    );
  }, [courses.data, search]);

  const all = courses.data ?? [];
  const active = all.filter((course) => course.status === 'active').length;
  const archived = all.length - active;
  const sections = all.reduce((sum, course) => sum + (course.sections?.length ?? 0), 0);
  const units = all.reduce((sum, course) => sum + Number(course.units ?? 0), 0);

  async function toggleStatus(course: AdminCourse) {
    setActionError('');
    setBusyId(course.id);
    try {
      await setCourseStatus(course.id, course.status === 'active' ? 'archived' : 'active');
      courses.reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not update the course');
    } finally {
      setBusyId('');
    }
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="p-4 gap-4">
      <View className="flex-row flex-wrap">
        <Stat label="Total Courses" value={String(all.length)} accent />
        <Stat label="Active" value={String(active)} />
        <Stat label="Archived" value={String(archived)} />
        <Stat label="Total Sections / Units" value={`${sections} / ${units}`} />
      </View>

      <Card size="full">
        <View className="gap-4">
          <View className="gap-3 lg:flex-row lg:items-center lg:justify-between">
            <View className="gap-0.5">
              <Text variant="subheading" weight="semibold">All Courses</Text>
              <Text variant="caption" color="muted">
                Create courses and switch them between active and archived.
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              <View className="flex-1 flex-row items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 dark:border-slate-700 lg:w-64">
                <Ionicons name="search-outline" size={14} color="#94a3b8" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search courses…"
                  className="flex-1 bg-transparent p-0 text-sm text-slate-900 dark:text-slate-100"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <Pressable
                onPress={() => setCreateOpen(true)}
                className="flex-row items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 active:opacity-80">
                <Ionicons name="add" size={14} color="#fff" />
                <Text variant="label" weight="semibold" color="white">Add Course</Text>
              </Pressable>
            </View>
          </View>

          {actionError ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-red-50 px-4 py-3 dark:bg-red-900/20">
              <Ionicons name="alert-circle-outline" size={16} color="#ef4444" />
              <Text className="flex-1 text-sm text-red-600 dark:text-red-400">{actionError}</Text>
            </View>
          ) : null}

          {courses.loading ? (
            <LoadingState label="Loading courses…" />
          ) : courses.error ? (
            <ErrorState error={courses.error} onRetry={courses.reload} />
          ) : rows.length === 0 ? (
            <EmptyState title="No courses found" description="Add a course to begin." icon="book-outline" />
          ) : (
            <View className="gap-2">
              {rows.map((course) => (
                <View
                  key={course.id}
                  className="flex-row items-center rounded-xl bg-slate-100 px-3 py-3 dark:bg-slate-800">
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: course.color + '22',
                    }}>
                    <Text variant="label" weight="bold" style={{ color: course.color }}>
                      {course.code.slice(0, 2)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }} className="ml-3 gap-0.5">
                    <Text variant="label" weight="semibold" numberOfLines={1}>{course.title}</Text>
                    <Text variant="caption" color="muted">
                      {course.code} · {course.units} units · {course.instructor?.full_name ?? 'Unassigned'}
                    </Text>
                  </View>
                  <View style={{ width: 64 }} className="items-end">
                    <Text variant="label" weight="semibold">{course.sections?.length ?? 0}</Text>
                    <Text variant="caption" color="muted">sections</Text>
                  </View>
                  <View style={{ width: 84 }} className="items-end">
                    <View
                      className={`rounded-full px-2 py-0.5 ${
                        course.status === 'active'
                          ? 'bg-green-100 dark:bg-green-900/40'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}>
                      <Text
                        variant="caption"
                        weight="semibold"
                        className={
                          course.status === 'active'
                            ? 'text-green-700 dark:text-green-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }>
                        {titleCase(course.status)}
                      </Text>
                    </View>
                  </View>
                  <View style={{ width: 104 }} className="items-end">
                    {busyId === course.id ? (
                      <ActivityIndicator size="small" color="#1d4ed8" />
                    ) : (
                      <Pressable
                        onPress={() => toggleStatus(course)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 active:opacity-70 dark:border-slate-600">
                        <Text variant="caption" weight="semibold" color="muted">
                          {course.status === 'active' ? 'Archive' : 'Activate'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </Card>

      <CourseModal
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        instructors={instructors.data ?? []}
        onCreated={() => {
          courses.reload();
          setCreateOpen(false);
        }}
      />
    </ScrollView>
  );
}

function CourseModal({
  visible,
  onClose,
  instructors,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  instructors: Array<{ id: string; full_name: string }>;
  onCreated: () => void;
}) {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [units, setUnits] = useState('3');
  const [color, setColor] = useState(PALETTE[0]);
  const [instructorId, setInstructorId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const valid = code.trim().length > 1 && title.trim().length > 2 && Number(units) > 0;

  async function submit() {
    setError('');
    setBusy(true);
    try {
      await createCourse({
        code,
        title,
        description,
        units: Number(units) || 3,
        color,
        instructorId,
      });
      setCode('');
      setTitle('');
      setDescription('');
      setUnits('3');
      setColor(PALETTE[0]);
      setInstructorId(null);
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the course');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalSheet visible={visible} title="Add a course" subtitle="Courses can be archived later without deleting data." onClose={onClose}>
      <View className="flex-row gap-3">
        <View className="w-28">
          <FormField
            label="Code"
            value={code}
            onChangeText={setCode}
            placeholder="IT101"
            autoCapitalize="characters"
          />
        </View>
        <View className="flex-1">
          <FormField label="Units" value={units} onChangeText={setUnits} keyboardType="number-pad" placeholder="3" />
        </View>
      </View>
      <FormField label="Title" value={title} onChangeText={setTitle} placeholder="Information Technology 101" />
      <FormField
        label="Description"
        value={description}
        onChangeText={setDescription}
        placeholder="Short course description"
        multiline
      />

      <View className="gap-1.5">
        <Text variant="caption" weight="semibold" color="muted">Instructor</Text>
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            onPress={() => setInstructorId(null)}
            className={`rounded-lg border px-3 py-1.5 ${
              instructorId === null ? 'border-blue-700 bg-blue-50 dark:bg-blue-900/30' : 'border-slate-200 dark:border-slate-700'
            }`}>
            <Text variant="caption" weight="semibold" className={instructorId === null ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500'}>
              Unassigned
            </Text>
          </Pressable>
          {instructors.map((instructor) => (
            <Pressable
              key={instructor.id}
              onPress={() => setInstructorId(instructor.id)}
              className={`rounded-lg border px-3 py-1.5 ${
                instructorId === instructor.id
                  ? 'border-blue-700 bg-blue-50 dark:bg-blue-900/30'
                  : 'border-slate-200 dark:border-slate-700'
              }`}>
              <Text
                variant="caption"
                weight="semibold"
                className={instructorId === instructor.id ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500'}>
                {instructor.full_name}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="gap-1.5">
        <Text variant="caption" weight="semibold" color="muted">Accent colour</Text>
        <View className="flex-row gap-2">
          {PALETTE.map((option) => (
            <Pressable
              key={option}
              onPress={() => setColor(option)}
              accessibilityLabel={`Use colour ${option}`}
              className={`h-8 w-8 items-center justify-center rounded-full ${color === option ? 'border-2 border-slate-900 dark:border-white' : ''}`}
              style={{ backgroundColor: option }}>
              {color === option && <Ionicons name="checkmark" size={16} color="#fff" />}
            </Pressable>
          ))}
        </View>
      </View>

      {error ? <Text variant="caption" className="text-red-600 dark:text-red-400">{error}</Text> : null}

      <Pressable
        onPress={submit}
        disabled={!valid || busy}
        className={`w-full rounded-xl p-3 ${valid && !busy ? 'bg-blue-700 active:bg-blue-800' : 'bg-slate-200 dark:bg-slate-700'}`}>
        {busy ? (
          <View className="flex-row items-center justify-center gap-2">
            <ActivityIndicator size="small" color="#fff" />
            <Text variant="label" weight="bold" color="white">Creating…</Text>
          </View>
        ) : (
          <Text
            variant="label"
            weight="bold"
            className={valid ? 'text-center text-white' : 'text-center text-slate-400 dark:text-slate-500'}>
            Create Course
          </Text>
        )}
      </Pressable>
    </ModalSheet>
  );
}
