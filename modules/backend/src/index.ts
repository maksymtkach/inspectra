import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth-router";
import { testsRouter } from "./routes/tests-router";
import { detectorRouter } from "./routes/detector-router";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors());
app.use(express.json());

app.use("/auth", authRouter);
app.use("/tests", testsRouter);
app.use("/detector", detectorRouter);

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
