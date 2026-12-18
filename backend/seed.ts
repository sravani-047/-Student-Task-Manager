import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from './config/db.ts';
import { AppMeta } from './models/AppMeta.ts';
import { StudySession } from './models/StudySession.ts';
import { Subject } from './models/Subject.ts';
import { Task, type TaskCategory, type TaskPriority, type TaskStatus } from './models/Task.ts';
import { addDaysIso, toIsoDateUtc } from './utils/dates.ts';

function dateAtNoon(iso: string): Date {
  return new Date(`${iso}T12:00:00.000Z`);
}

function completedTimestamp(iso: string, hourUtc: number): Date {
  const hh = String(hourUtc).padStart(2, '0');
  return new Date(`${iso}T${hh}:20:00.000Z`);
}

export async function seedDatabaseIfEmpty(force = false): Promise<boolean> {
  if (!force && process.env.SEED_SAMPLE_DATA === 'false') {
    return false;
  }

  if (!force) {
    const marker = await AppMeta.findOne({ key: 'initial_seed_v1' }).lean();
    if (marker) {
      return false;
    }
    const existingSubjects = await Subject.countDocuments();
    const existingTasks = await Task.countDocuments();
    if (existingSubjects > 0 || existingTasks > 0) {
      await AppMeta.updateOne(
        { key: 'initial_seed_v1' },
        { $set: { value: true } },
        { upsert: true }
      );
      return false;
    }
  } else {
    await Promise.all([
      Task.deleteMany({}),
      StudySession.deleteMany({}),
      Subject.deleteMany({}),
      AppMeta.deleteMany({ key: 'initial_seed_v1' }),
    ]);
  }

  const today = toIsoDateUtc(new Date());

  const subjectDefs = [
    {
      name: 'Data Structures',
      code: 'CS 201',
      instructor: 'Prof. R. Subramanian',
      color: '#5B46D9',
      targetHoursPerWeek: 8,
      description: 'Trees, graphs, hashing, balanced search structures, and complexity proofs.',
    },
    {
      name: 'Database Systems',
      code: 'CS 310',
      instructor: 'Dr. Hannah Lindqvist',
      color: '#2589D8',
      targetHoursPerWeek: 7,
      description: 'Relational design, indexing, transactions, query planning, and document stores.',
    },
    {
      name: 'Linear Algebra',
      code: 'MATH 240',
      instructor: 'Prof. David Okafor',
      color: '#0D9488',
      targetHoursPerWeek: 6,
      description: 'Vector spaces, eigenvalues, orthogonality, and singular value decomposition.',
    },
    {
      name: 'Computer Networks',
      code: 'CS 342',
      instructor: 'Dr. Mei-Ling Zhou',
      color: '#7C3AED',
      targetHoursPerWeek: 5,
      description: 'TCP/IP layering, congestion control, routing protocols, and TLS security.',
    },
    {
      name: 'Technical Writing',
      code: 'ENG 208',
      instructor: 'Prof. Claire Bennett',
      color: '#0284C7',
      targetHoursPerWeek: 3,
      description: 'Architecture proposals, API documentation, and empirical research summaries.',
    },
  ];

  const createdSubjects = await Subject.insertMany(subjectDefs);
  const byName = new Map(createdSubjects.map((s) => [s.name, s]));

  interface SeedTask {
    title: string;
    description: string;
    subjectName: string;
    category: TaskCategory;
    dueOffset: number;
    priority: TaskPriority;
    status: TaskStatus;
    estimatedMinutes: number;
    completedOffset?: number;
  }

  const taskDefs: SeedTask[] = [
    {
      title: 'Implement Dijkstra shortest path lab',
      description: 'Build an adjacency-list priority queue solver and benchmark on 50k sparse nodes.',
      subjectName: 'Data Structures',
      category: 'Lab',
      dueOffset: -2,
      priority: 'High',
      status: 'In Progress',
      estimatedMinutes: 120,
    },
    {
      title: 'Normalize library schema to BCNF',
      description: 'Decompose functional dependencies, prove lossless joins, and attach ER diagram.',
      subjectName: 'Database Systems',
      category: 'Assignment',
      dueOffset: 0,
      priority: 'High',
      status: 'In Progress',
      estimatedMinutes: 90,
    },
    {
      title: 'Problem Set 8: Eigenvalues and diagonalization',
      description: 'Complete questions 1–10 in chapter 5 and verify numerical solutions.',
      subjectName: 'Linear Algebra',
      category: 'Assignment',
      dueOffset: 0,
      priority: 'Medium',
      status: 'Pending',
      estimatedMinutes: 75,
    },
    {
      title: 'Read RFC 9110 caching semantics summary',
      description: 'Take concise notes on ETag validation, Cache-Control directives, and freshness.',
      subjectName: 'Computer Networks',
      category: 'Reading',
      dueOffset: 0,
      priority: 'Low',
      status: 'Pending',
      estimatedMinutes: 40,
    },
    {
      title: 'Wireshark TCP handshake trace analysis',
      description: 'Annotate SYN/ACK sequence numbers, window scaling, and one retransmission event.',
      subjectName: 'Computer Networks',
      category: 'Lab',
      dueOffset: 1,
      priority: 'High',
      status: 'Pending',
      estimatedMinutes: 85,
    },
    {
      title: 'Draft capstone API specification memo',
      description: 'Write endpoint contracts, status code tables, and authentication rationale.',
      subjectName: 'Technical Writing',
      category: 'Project',
      dueOffset: 2,
      priority: 'Medium',
      status: 'In Progress',
      estimatedMinutes: 60,
    },
    {
      title: 'Quiz 6: B-Tree and hash indexing',
      description: 'Review page splits, clustered vs secondary indexes, and range scan costs.',
      subjectName: 'Database Systems',
      category: 'Quiz',
      dueOffset: 3,
      priority: 'Medium',
      status: 'Pending',
      estimatedMinutes: 50,
    },
    {
      title: 'Midterm review sheet: balanced BSTs & heaps',
      description: 'Summarize AVL rotations, Red-Black invariants, and amortized heapify bounds.',
      subjectName: 'Data Structures',
      category: 'Exam',
      dueOffset: 5,
      priority: 'High',
      status: 'Pending',
      estimatedMinutes: 150,
    },
    {
      title: 'Orthogonal projections & Gram-Schmidt exercises',
      description: 'Work through odd-numbered practice proofs before Tuesday recitation.',
      subjectName: 'Linear Algebra',
      category: 'Assignment',
      dueOffset: 6,
      priority: 'Medium',
      status: 'Pending',
      estimatedMinutes: 65,
    },
    {
      title: 'Peer-review partner architecture proposal',
      description: 'Leave structured feedback on clarity, diagrams, and quantitative constraints.',
      subjectName: 'Technical Writing',
      category: 'Assignment',
      dueOffset: 8,
      priority: 'Low',
      status: 'Pending',
      estimatedMinutes: 45,
    },
    // Completed tasks over the past week so analytics charts reflect real history
    {
      title: 'AVL tree deletion rotation unit tests',
      description: 'Cover left-right and right-left double rotations with property-based checks.',
      subjectName: 'Data Structures',
      category: 'Lab',
      dueOffset: -5,
      priority: 'High',
      status: 'Completed',
      estimatedMinutes: 95,
      completedOffset: -5,
    },
    {
      title: 'Matrix rank and nullspace worksheet',
      description: 'Submit scanned steps verifying the rank-nullity theorem across 4 matrices.',
      subjectName: 'Linear Algebra',
      category: 'Assignment',
      dueOffset: -4,
      priority: 'Medium',
      status: 'Completed',
      estimatedMinutes: 60,
      completedOffset: -4,
    },
    {
      title: 'SQL window functions practice lab',
      description: 'Write ranking, running-total, and cohort retention queries on course dataset.',
      subjectName: 'Database Systems',
      category: 'Lab',
      dueOffset: -3,
      priority: 'Medium',
      status: 'Completed',
      estimatedMinutes: 80,
      completedOffset: -3,
    },
    {
      title: 'Subnetting & CIDR block allocation quiz',
      description: 'Completed timed online quiz with subnet mask breakdown notes.',
      subjectName: 'Computer Networks',
      category: 'Quiz',
      dueOffset: -2,
      priority: 'Medium',
      status: 'Completed',
      estimatedMinutes: 35,
      completedOffset: -2,
    },
    {
      title: 'Executive summary revision for lab report',
      description: 'Tightened opening paragraph and aligned metrics table formatting.',
      subjectName: 'Technical Writing',
      category: 'Assignment',
      dueOffset: -1,
      priority: 'Low',
      status: 'Completed',
      estimatedMinutes: 40,
      completedOffset: -1,
    },
    {
      title: 'MongoDB aggregation pipeline warmup',
      description: 'Compare $match/$group stages and explain index utilization.',
      subjectName: 'Database Systems',
      category: 'Reading',
      dueOffset: -1,
      priority: 'Medium',
      status: 'Completed',
      estimatedMinutes: 45,
      completedOffset: -1,
    },
    {
      title: 'Graph BFS & DFS traversal dry run',
      description: 'Trace discovery/finish timestamps and classify tree, back, and cross edges.',
      subjectName: 'Data Structures',
      category: 'Reading',
      dueOffset: 0,
      priority: 'Low',
      status: 'Completed',
      estimatedMinutes: 30,
      completedOffset: 0,
    },
  ];

  const createdTasks = await Task.insertMany(
    taskDefs.map((item, idx) => {
      const subject = byName.get(item.subjectName)!;
      const dueIso = addDaysIso(today, item.dueOffset);
      return {
        title: item.title,
        description: item.description,
        subject: subject._id,
        subjectName: subject.name,
        category: item.category,
        dueDate: dateAtNoon(dueIso),
        priority: item.priority,
        status: item.status,
        estimatedMinutes: item.estimatedMinutes,
        completedAt:
          item.status === 'Completed'
            ? completedTimestamp(addDaysIso(today, item.completedOffset ?? 0), 14 + (idx % 6))
            : null,
      };
    })
  );

  const taskByTitle = new Map(createdTasks.map((t) => [t.title, t]));

  const sessionDefs = [
    {
      title: 'Finish BCNF decomposition proofs',
      subjectName: 'Database Systems',
      taskTitle: 'Normalize library schema to BCNF',
      offset: 0,
      startTime: '09:00',
      endTime: '10:30',
      durationMinutes: 90,
      notes: 'Double-check candidate keys for the Loans and Copies relations.',
      completed: true,
    },
    {
      title: 'Debug Dijkstra min-heap benchmark',
      subjectName: 'Data Structures',
      taskTitle: 'Implement Dijkstra shortest path lab',
      offset: 0,
      startTime: '13:00',
      endTime: '14:30',
      durationMinutes: 90,
      notes: 'Profile edge relaxation count and fix stale-entry skip condition.',
      completed: false,
    },
    {
      title: 'Eigenvalue problem set Q1–Q6',
      subjectName: 'Linear Algebra',
      taskTitle: 'Problem Set 8: Eigenvalues and diagonalization',
      offset: 0,
      startTime: '16:00',
      endTime: '17:15',
      durationMinutes: 75,
      notes: 'Focus on characteristic polynomials and multiplicity checks.',
      completed: false,
    },
    {
      title: 'Review RFC 9110 caching chapter',
      subjectName: 'Computer Networks',
      taskTitle: 'Read RFC 9110 caching semantics summary',
      offset: 0,
      startTime: '19:30',
      endTime: '20:15',
      durationMinutes: 45,
      notes: 'Summarize stale-while-revalidate examples.',
      completed: false,
    },
    {
      title: 'Inspect Wireshark TCP capture',
      subjectName: 'Computer Networks',
      taskTitle: 'Wireshark TCP handshake trace analysis',
      offset: 1,
      startTime: '10:00',
      endTime: '11:30',
      durationMinutes: 90,
      notes: 'Capture handshake sequence diagram screenshots.',
      completed: false,
    },
    {
      title: 'Outline capstone API spec tables',
      subjectName: 'Technical Writing',
      taskTitle: 'Draft capstone API specification memo',
      offset: 1,
      startTime: '14:00',
      endTime: '15:00',
      durationMinutes: 60,
      notes: 'Keep endpoint naming consistent across sections.',
      completed: false,
    },
    // Recent completed sessions for weekly productivity chart
    {
      title: 'AVL deletion walkthrough',
      subjectName: 'Data Structures',
      offset: -5,
      startTime: '10:00',
      endTime: '12:00',
      durationMinutes: 120,
      notes: 'Practiced double rotations on whiteboard.',
      completed: true,
    },
    {
      title: 'Rank-nullity proofs session',
      subjectName: 'Linear Algebra',
      offset: -4,
      startTime: '15:00',
      endTime: '16:30',
      durationMinutes: 90,
      notes: 'Verified basis extraction steps.',
      completed: true,
    },
    {
      title: 'SQL window function drills',
      subjectName: 'Database Systems',
      offset: -3,
      startTime: '11:00',
      endTime: '12:30',
      durationMinutes: 90,
      notes: 'Tested PARTITION BY and ROWS BETWEEN frames.',
      completed: true,
    },
    {
      title: 'CIDR subnetting practice',
      subjectName: 'Computer Networks',
      offset: -2,
      startTime: '17:00',
      endTime: '18:00',
      durationMinutes: 60,
      notes: 'Completed timed calculation sheet.',
      completed: true,
    },
    {
      title: 'MongoDB indexing & pipelines',
      subjectName: 'Database Systems',
      offset: -1,
      startTime: '13:30',
      endTime: '15:00',
      durationMinutes: 90,
      notes: 'Reviewed compound index ESR rule.',
      completed: true,
    },
    {
      title: 'Lab report executive summary edit',
      subjectName: 'Technical Writing',
      offset: -1,
      startTime: '18:00',
      endTime: '18:45',
      durationMinutes: 45,
      notes: 'Cut passive phrasing and checked citations.',
      completed: true,
    },
  ];

  await StudySession.insertMany(
    sessionDefs.map((s) => {
      const subject = byName.get(s.subjectName)!;
      const linkedTask = s.taskTitle ? taskByTitle.get(s.taskTitle) : undefined;
      const iso = addDaysIso(today, s.offset);
      return {
        title: s.title,
        subject: subject._id,
        subjectName: subject.name,
        task: linkedTask ? linkedTask._id : null,
        scheduledDate: iso,
        startTime: s.startTime,
        endTime: s.endTime,
        durationMinutes: s.durationMinutes,
        notes: s.notes,
        completed: s.completed,
        completedAt: s.completed ? completedTimestamp(iso, 16) : null,
      };
    })
  );

  await AppMeta.updateOne(
    { key: 'initial_seed_v1' },
    { $set: { value: true } },
    { upsert: true }
  );

  return true;
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const force = process.argv.includes('--force');
  connectDatabase()
    .then(() => seedDatabaseIfEmpty(force))
    .then((seeded) => {
      console.log(
        seeded
          ? 'Seeded Student Task Manager sample records into MongoDB.'
          : 'Database already initialized. Pass --force to reset sample data.'
      );
    })
    .catch((err) => {
      console.error('Seed failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(() => disconnectDatabase());
}
