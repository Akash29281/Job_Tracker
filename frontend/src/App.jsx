import "./App.css";
import Button from "./components/common/button";
import { useState, useEffect } from "react";

function App() {
  // State
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("");

  // Api fetching

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch(
          "https://jsonplaceholder.typicode.com/users",
        );
        const data = await response.json();
        setUsers(data);
        
      } catch (error) {
        console.log("Error fetching users:", error);
        setError("Something went wrong!")
      }finally{
        setLoading(false)
      }
    };
    fetchUsers();
  }, []);
  // UI
  return (
    <div>
      <h1>My Users</h1>
      <p >{loading && <p>Loading users...</p>}</p>      
      <p >{error && <p>{error}</p>}</p>      
      {users.map((user) => (
        <div key={user.id}>
          <h3>{user.name}</h3>
          <p>{user.email}</p>
        </div>
      ))}
    </div>
  );
}

export default App;
