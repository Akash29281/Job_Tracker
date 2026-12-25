import React from "react";
import { useState } from "react";

function Login(){

    const [email, setEmail] = useState("");
    const[password, setPassword] = useState("")


return(
    <div>
        <input type="email"
        placeholder="Enter email"
        value={email}
        onChange={(e)=> setEmail(e.target.value)} />

        <input type="password"
        placeholder="Enter password"
        value={password}
        onChange={(e)=> setEmail(e.target.value)} />
    </div>
)
}

export default Login