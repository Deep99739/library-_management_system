const mysql = require("mysql2/promise");
require("dotenv").config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  ssl: {
    rejectUnauthorized: false,
  },
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Initialize database tables
async function initDB() {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const createBooksTable = `
      CREATE TABLE IF NOT EXISTS books (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        author VARCHAR(255) NOT NULL,
        category VARCHAR(255) NOT NULL,
        count INT NOT NULL
      )
    `;
    await connection.query(createBooksTable);

    const createUsersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        age INT NOT NULL
      )
    `;
    await connection.query(createUsersTable);

    const createIssueBooksTable = `
      CREATE TABLE IF NOT EXISTS issue_books (
        id INT AUTO_INCREMENT PRIMARY KEY,
        bookId INT NOT NULL,
        userId INT NOT NULL,
        issueDate DATE NOT NULL,
        FOREIGN KEY (bookId) REFERENCES books(id),
        FOREIGN KEY (userId) REFERENCES users(id)
      )
    `;
    await connection.query(createIssueBooksTable);

    await connection.commit();
    console.log("Database tables initialized successfully");
  } catch (error) {
    await connection.rollback();
    console.error("Error initializing database tables:", error);
    throw error;
  } finally {
    connection.release();
  }
}

// Add user
async function addUser(name, email, phone, age) {
  const [result] = await pool.query(
    "INSERT INTO users (name, email, phone, age) VALUES (?, ?, ?, ?)",
    [name, email, phone, age]
  );
  return result;
}

// Add book
async function addBook(title, author, category, count) {
  const [result] = await pool.query(
    "INSERT INTO books (title, author, category, count) VALUES (?, ?, ?, ?)",
    [title, author, category, count]
  );
  return result;
}

// Issue book with transaction
async function issueBook(bookId, userId, issueDate) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Check if book exists and has copies (lock row for update)
    const [books] = await connection.query(
      "SELECT * FROM books WHERE id = ? FOR UPDATE",
      [bookId]
    );
    if (books.length === 0 || books[0].count <= 0) {
      throw new Error("Book not available");
    }

    // Check if user exists
    const [users] = await connection.query("SELECT * FROM users WHERE id = ?", [
      userId,
    ]);
    if (users.length === 0) {
      throw new Error("User does not exist");
    }

    // Check if already issued
    const [issues] = await connection.query(
      "SELECT * FROM issue_books WHERE bookId = ? AND userId = ?",
      [bookId, userId]
    );
    if (issues.length > 0) {
      throw new Error("Book already issued to this user");
    }

    // Issue book
    await connection.query(
      "INSERT INTO issue_books (bookId, userId, issueDate) VALUES (?, ?, ?)",
      [bookId, userId, issueDate]
    );

    // Decrement count
    await connection.query("UPDATE books SET count = count - 1 WHERE id = ?", [
      bookId,
    ]);

    await connection.commit();
    return "Book issued successfully";
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Return book with transaction
async function returnBook(bookId, userId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Check if issued (lock row)
    const [issues] = await connection.query(
      "SELECT * FROM issue_books WHERE bookId = ? AND userId = ? FOR UPDATE",
      [bookId, userId]
    );
    if (issues.length === 0) {
      throw new Error("Book not issued to this user");
    }

    // Remove issue record
    await connection.query(
      "DELETE FROM issue_books WHERE bookId = ? AND userId = ?",
      [bookId, userId]
    );

    // Increment count
    await connection.query("UPDATE books SET count = count + 1 WHERE id = ?", [
      bookId,
    ]);

    await connection.commit();
    return "Book returned successfully";
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  initDB,
  addUser,
  addBook,
  issueBook,
  returnBook,
};
