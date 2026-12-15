import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useDialogA11y } from './useDialogA11y';

function Dialog({ isOpen, onClose, disabled, label, children }) {
  const ref = useDialogA11y({ isOpen, onClose, disabled });
  if (!isOpen) return null;
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
      <button type="button">first in {label}</button>
      {children}
      <button type="button">last in {label}</button>
    </div>
  );
}

function Harness({ disabled = false }) {
  const [outer, setOuter] = useState(false);
  const [inner, setInner] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOuter(true)}>open</button>
      <Dialog isOpen={outer} onClose={() => setOuter(false)} disabled={disabled} label="outer">
        <button type="button" onClick={() => setInner(true)}>open inner</button>
        <Dialog isOpen={inner} onClose={() => setInner(false)} label="inner" />
      </Dialog>
    </>
  );
}

const press = (key, options = {}) => fireEvent.keyDown(document, { key, ...options });

describe('useDialogA11y', () => {
  it('closes the dialog on Escape and returns focus to the opener', () => {
    render(<Harness />);
    const opener = screen.getByText('open');
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog', { name: 'outer' })).toHaveFocus();

    press('Escape');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('closes only the top dialog when two are open', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('open'));
    fireEvent.click(screen.getByText('open inner'));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);

    press('Escape');
    expect(screen.queryByRole('dialog', { name: 'inner' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'outer' })).toBeInTheDocument();
  });

  it('ignores Escape while disabled', () => {
    const onClose = vi.fn();
    render(<Dialog isOpen onClose={onClose} disabled label="saving" />);
    press('Escape');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps Tab inside the dialog', () => {
    render(<Dialog isOpen onClose={() => {}} label="trap" />);
    const first = screen.getByText('first in trap');
    const last = screen.getByText('last in trap');
    // jsdom has no layout, so mark the buttons as visible for the focus filter.
    [first, last].forEach((el) => Object.defineProperty(el, 'offsetParent', { get: () => document.body }));

    last.focus();
    press('Tab');
    expect(first).toHaveFocus();

    press('Tab', { shiftKey: true });
    expect(last).toHaveFocus();
  });
});
