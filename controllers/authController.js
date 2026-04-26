import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { dbAsync } from '../config/db.js';

const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET || 'attendance_secret', { expiresIn: '8h' });

const isBcryptHash = (value) => typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);

const passwordMatches = async (plainTextPassword, storedPassword) => {
  if (typeof storedPassword !== 'string' || !plainTextPassword) {
    return false;
  }

  if (isBcryptHash(storedPassword)) {
    return bcrypt.compare(plainTextPassword, storedPassword);
  }

  return plainTextPassword === storedPassword;
};

const normalizeUsername = (value) => (typeof value === 'string' ? value.trim() : '');

const findFaculty = async (username) => {
  const normalized = normalizeUsername(username);
  if (!normalized) return null;

  return dbAsync.get(
    `SELECT * FROM FACULTY
     WHERE faculty_username = ?
       OR CAST(faculty_id AS TEXT) = ?
     LIMIT 1`,
    [normalized, normalized]
  );
};

const findStudent = async (username) => {
  const normalized = normalizeUsername(username);
  if (!normalized) return null;

  return dbAsync.get(
    `SELECT * FROM STUDENT
     WHERE stud_username = ?
       OR CAST(student_id AS TEXT) = ?
     LIMIT 1`,
    [normalized, normalized]
  );
};

export const facultyLogin = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'username and password are required' });

  const faculty = await findFaculty(username);
  if (!faculty) return res.status(401).json({ message: 'Invalid credentials' });

  const valid = await passwordMatches(password, faculty.faculty_password);
  if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

  const token = signToken({ role: 'faculty', id: faculty.faculty_id, username: faculty.faculty_username });
  return res.json({
    token,
    user: {
      id: faculty.faculty_id,
      name: faculty.faculty_name,
      username: faculty.faculty_username,
      role: 'faculty'
    }
  });
};

export const studentLogin = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'username and password are required' });

  const student = await findStudent(username);
  if (!student) return res.status(401).json({ message: 'Invalid credentials' });

  const valid = await passwordMatches(password, student.student_password);
  if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

  const token = signToken({ role: 'student', id: student.student_id, username: student.stud_username });
  return res.json({
    token,
    user: {
      id: student.student_id,
      name: student.stud_name,
      username: student.stud_username,
      role: 'student'
    }
  });
};
