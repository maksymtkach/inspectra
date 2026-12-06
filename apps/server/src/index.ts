import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth-router";
import { testsRouter } from "./routes/tests-router";
import { detectorRouter } from "./routes/detector-router";
import { flashcardsRouter } from "./routes/flashcards-router";
import { requireEnv } from "./lib/env";

const app = express();
const PORT = Number(requireEnv("PORT"));

app.use(cors());
app.use(express.json());

app.use("/auth", authRouter);
app.use("/tests", testsRouter);
app.use("/detector", detectorRouter);
app.use("/flashcard-sets", flashcardsRouter);

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
