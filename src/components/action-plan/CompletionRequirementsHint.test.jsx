import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import CompletionRequirementsHint from './CompletionRequirementsHint';

describe('CompletionRequirementsHint', () => {
  afterEach(cleanup);

  it('says nothing while the plan is still in progress', () => {
    for (const status of ['Open', 'On Progress', 'Blocked', undefined, null, '']) {
      const { container } = render(<CompletionRequirementsHint status={status} />);
      expect(container, `rendered for ${status}`).toBeEmptyDOMElement();
      cleanup();
    }
  });

  it('asks an Achieved plan for evidence that someone else can open', () => {
    render(<CompletionRequirementsHint status="Achieved" />);

    expect(screen.getByText(/Marking Achieved/)).toBeInTheDocument();
    expect(screen.getByText(/At least one piece of evidence/)).toBeInTheDocument();
    expect(screen.getByText(/other people can open/)).toBeInTheDocument();
  });

  it('tells an Achieved plan it is heading for grading', () => {
    render(<CompletionRequirementsHint status="Achieved" />);
    expect(screen.getByText(/joins the grading queue/)).toBeInTheDocument();
  });

  it('asks a Not Achieved plan for the cause as well as evidence', () => {
    render(<CompletionRequirementsHint status="Not Achieved" />);

    expect(screen.getByText(/Marking Not Achieved/)).toBeInTheDocument();
    expect(screen.getByText(/At least one piece of evidence/)).toBeInTheDocument();
    expect(screen.getByText(/cause category/)).toBeInTheDocument();
  });

  it('warns that Not Achieved scores zero and steers unfinished work elsewhere', () => {
    // The consequence nobody was told: it is scored automatically and never reaches a
    // grader, so choosing it for work that is merely late throws the score away.
    render(<CompletionRequirementsHint status="Not Achieved" />);

    const note = screen.getByText(/scored 0 automatically/);
    expect(note).toBeInTheDocument();
    expect(note).toHaveTextContent(/skips the grading queue/);
    expect(note).toHaveTextContent(/choose On Progress/);
  });

  it('does not promise grading to a plan that will never be graded', () => {
    render(<CompletionRequirementsHint status="Not Achieved" />);
    expect(screen.queryByText(/^After the month closes, this plan joins the grading queue/)).not.toBeInTheDocument();
  });

  it('marks evidence optional for Not Achieved when the policy is off', () => {
    render(<CompletionRequirementsHint status="Not Achieved" evidenceRequired={false} />);
    expect(screen.queryByText(/At least one piece of evidence/)).not.toBeInTheDocument();
    expect(screen.getByText(/Evidence is optional/)).toBeInTheDocument();
    expect(screen.getByText(/cause category/)).toBeInTheDocument();
  });
});
