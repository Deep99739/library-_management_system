const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const path = require("path");
const {
  pool,
  initDB,
  addUser,
  addBook,
  issueBook,
  returnBook,
} = require("./db");

const app = express();
app.use(cors());

// Middleware
app.use(bodyParser.json());
// Use the client app
app.use(express.static(path.join(__dirname, "client", "build")));

// Initialize Database
initDB()
  .then(() => {
    console.log("Database initialized");
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    // Don't exit process, might just be connection issue that can resolve
  });

// Routes
app.post("/api/users", async (req, res) => {
  const { name, email, phone, age } = req.body;
  try {
    const result = await addUser(name, email, phone, age);
    console.log("User inserted:", result);
    res.status(201).json({ message: "User created successfully" });
  } catch (err) {
    console.error("Error inserting user:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

app.post("/api/addbooks", async (req, res) => {
  const { title, author, category, count } = req.body;
  try {
    const result = await addBook(title, author, category, count);
    console.log("Book added:", result);
    res.status(201).json({ message: "Book added successfully" });
  } catch (err) {
    console.error("Error adding book:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

app.post("/api/issuebook", async (req, res) => {
  const { bookId, userId, issueDate } = req.body;
  try {
    const message = await issueBook(bookId, userId, issueDate);
    console.log("Book issued:", message);
    res.status(201).json({ message });
  } catch (err) {
    console.error("Error issuing book:", err);
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

app.post("/api/returnbook", async (req, res) => {
  const { bookId, userId } = req.body;
  try {
    const message = await returnBook(bookId, userId);
    console.log("Book returned:", message);
    res.status(200).json({ message });
  } catch (err) {
    console.error("Error returning book:", err);
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

app.get("/api/recentissue", async (req, res) => {
  const query = `
      SELECT 
        issue_books.issueDate,
        issue_books.bookId,
        books.title,
        issue_books.userId,
        users.name AS userName
      FROM 
        issue_books
      INNER JOIN 
        books ON issue_books.bookId = books.id
      INNER JOIN 
        users ON issue_books.userId = users.id
      ORDER BY 
        issue_books.id DESC 
      LIMIT 
        5`;
  try {
    const [results] = await pool.query(query);
    res.json(results);
  } catch (err) {
    console.error("Error fetching recent issues:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/showusers", async (req, res) => {
  const query = "SELECT * FROM users ORDER BY id DESC LIMIT 10";
  try {
    const [results] = await pool.query(query);
    res.json(results);
  } catch (err) {
    console.error("Error fetching users:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/showbooks", async (req, res) => {
  const query = "SELECT * FROM books WHERE count != 0";
  try {
    const [results] = await pool.query(query);
    res.json(results);
  } catch (err) {
    console.error("Error fetching books:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "client", "build", "index.html"));
});

// Port
const PORT = process.env.PORT || 5000;

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
