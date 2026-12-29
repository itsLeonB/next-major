import type { nextStep } from './goals';
import type { MascotPose } from './mascot';

export function stepCopy(
  kind: ReturnType<typeof nextStep>['kind'],
  name: string,
  completed: number,
) {
  const copy: Record<typeof kind, { text: [string, string, string]; pose: MascotPose }> = {
    profile: {
      text: [
        'Dream big. Start with one small step.',
        'Set your study direction, discover opportunities, and prepare your applications. Majo is with you at every step.',
        'Set study goals',
      ],
      pose: 'wave',
    },
    explore: {
      text: [
        'Find your first opportunity',
        'Find scholarships or universities that align with your goals.',
        'Explore opportunities',
      ],
      pose: 'search',
    },
    submitted: {
      text: [
        'You’ve taken a big step.',
        'Your submission is recorded. Check the official portal and prepare for what comes next.',
        'View submissions',
      ],
      pose: 'celebrate',
    },
    overdue: {
      text: [
        'Let’s adjust your next step.',
        'A personal target has passed. Adjust the date and continue with a manageable task.',
        'Review target',
      ],
      pose: 'rest',
    },
    requirements: {
      text: [
        'Understand the requirements. Make an informed choice.',
        `Start with the official requirements for ${name}. Note what you need to prepare.`,
        'Review requirements',
      ],
      pose: 'search',
    },
    preparation: {
      text: [
        'A little more prepared, every day.',
        `${name}: ${completed} of 5 preparation steps complete. Choose your next task.`,
        'Continue preparation',
      ],
      pose: 'study',
    },
    target: {
      text: [
        'Your preparation is ready for a date.',
        'Set a personal target after checking the official dates. Leave yourself time to review your application.',
        'Set personal target',
      ],
      pose: 'plan',
    },
    submit: {
      text: [
        'Ready for the next step?',
        'Review your documents, submit through the official portal, then record your submission here.',
        'Review application',
      ],
      pose: 'plan',
    },
  };
  const [title, description, button] = copy[kind].text;
  return { title, description, button, pose: copy[kind].pose };
}
