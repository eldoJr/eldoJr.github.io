import type { Metadata } from "next";
import { Collection } from "../../components/work/Collection";
import { projects } from "../../lib/projects";
import "./work.css";

export const metadata: Metadata = {
  title: "Work — StudioBench",
  description: "Selected full-stack projects: DeepChess, VoxelMarket, Lumina, ResumeIQ, Codepilot, TypeChord and ArchiLogger.",
};

export default function WorkPage() {
  return <Collection projects={projects} />;
}
