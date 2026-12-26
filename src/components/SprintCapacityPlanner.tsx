import React from 'react';
import { ProjectState } from '../types/agile';
import { SprintCapacityCalculator } from './SprintCapacityCalculator';

interface SprintCapacityPlannerProps {
  project: ProjectState;
  committedSprintPoints: number;
}

/**
 * Backwards-compatible wrapper delegating to the full SprintCapacityCalculator.
 */
export const SprintCapacityPlanner: React.FC<SprintCapacityPlannerProps> = ({
  project,
  committedSprintPoints,
}) => (
  <SprintCapacityCalculator
    project={project}
    committedSprintPoints={committedSprintPoints}
    variant="embedded"
  />
);
