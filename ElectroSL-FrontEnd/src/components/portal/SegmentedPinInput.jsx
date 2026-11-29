import { useRef } from 'react';

export default function SegmentedPinInput({
  value = '',
  onChange,
  length = 6,
  disabled = false,
  inputRef,
  onEnter,
}) {
  const internalRefs = useRef([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  const setRef = (index) => (el) => {
    internalRefs.current[index] = el;
    if (index === 0 && inputRef) {
      inputRef.current = el;
    }
  };

  const updateAtIndex = (index, digit) => {
    const next = [...digits];
    next[index] = digit;
    onChange(next.join('').slice(0, length));
  };

  const handleInputChange = (index, rawValue) => {
    if (disabled) return;
    const clean = String(rawValue || '').replace(/\D/g, '');
    if (!clean) {
      updateAtIndex(index, '');
      return;
    }

    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < clean.length && index + i < length; i += 1) {
        next[index + i] = clean[i];
      }
      onChange(next.join('').slice(0, length));
      const focusIdx = Math.min(length - 1, index + clean.length);
      internalRefs.current[focusIdx]?.focus();
      return;
    }

    updateAtIndex(index, clean[0]);
    if (index < length - 1) {
      internalRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (disabled) return;
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (digits[index]) {
        updateAtIndex(index, '');
      } else if (index > 0) {
        updateAtIndex(index - 1, '');
        internalRefs.current[index - 1]?.focus();
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      internalRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault();
      internalRefs.current[index + 1]?.focus();
    } else if (event.key === 'Enter' && onEnter) {
      event.preventDefault();
      onEnter();
    }
  };

  const handlePaste = (event) => {
    if (disabled) return;
    const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    event.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(length - 1, pasted.length - 1);
    if (focusIdx >= 0) {
      internalRefs.current[focusIdx]?.focus();
    }
  };

  return (
    <div className="portal-pin-digits" onPaste={handlePaste} role="group" aria-label="6-digit customer PIN input">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={setRef(index)}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleInputChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onFocus={(e) => e.target.select()}
          className="portal-pin-input"
          aria-label={`PIN digit ${index + 1}`}
        />
      ))}
    </div>
  );
}
