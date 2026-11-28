import React, { useState, useEffect, useRef } from 'react';
import { reportError } from '@dash0/sdk-web';
import './App.css';

// The SDK's fetch instrumentation spans every request and propagates traceparent, so
// the happy path needs no instrumentation here.
//
// reportError is needed because these failures are *caught* -- the @dash0/error
// instrumentation only sees uncaught ones.

// The hero pile: [x, width, tilt in degrees, colour]. Red = the app, purple = the platform.
const PILE = [
  [30, 320, 0, 'red'],
  [78, 270, -3, 'purple'],
  [50, 290, 2.5, 'red'],
  [96, 240, -1.5, 'purple'],
  [70, 250, 4, 'red'],
  [120, 200, 9, 'purple'],
];

// A ticket outline: rounded corners and a notch on each side.
const ticketPath = (w) =>
  `M0 4a4 4 0 0 1 4-4H${w - 4}a4 4 0 0 1 4 4V8a7 7 0 0 0 0 14V26a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V22a7 7 0 0 0 0-14Z`;

function TicketIcon() {
  return (
    <svg className="ticket-icon" viewBox="0 0 22 14" aria-hidden="true">
      <path d="M1.5 3a1.5 1.5 0 0 1 1.5-1.5h16A1.5 1.5 0 0 1 20.5 3v1.8a2.2 2.2 0 0 0 0 4.4V11a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 11V9.2a2.2 2.2 0 0 0 0-4.4Z" />
      <line x1="7" y1="3.5" x2="7" y2="10.5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
    </svg>
  );
}

function App() {
  const [todos, setTodos] = useState([]);
  const [newTodo, setNewTodo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [eventsOpen, setEventsOpen] = useState(false);
  const eventsRef = useRef(null);

  // Close the events dropdown on an outside click or Escape.
  useEffect(() => {
    if (!eventsOpen) return undefined;
    const onClick = (e) => { if (eventsRef.current && !eventsRef.current.contains(e.target)) setEventsOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setEventsOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey); };
  }, [eventsOpen]);

  // Load todos and notifications on component mount
  useEffect(() => {
    loadTodos();
    loadNotifications();
    // Refresh notifications every 2 seconds
    const interval = setInterval(loadNotifications, 2000);
    return () => clearInterval(interval);
  }, []);

  const loadTodos = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/todos');

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setTodos(data.content || []);
    } catch (err) {
      console.error('Error loading todos:', err);
      setError('Failed to load todos');
      reportError(err, { attributes: { 'user.action': 'load_todos' } });
    } finally {
      setIsLoading(false);
    }
  };

  const createTodo = async (e) => {
    e.preventDefault();

    try {
      setIsLoading(true);
      setError('');

      const response = await fetch('/todos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: newTodo }),
      });

      if (response.ok) {
        const createdTodo = await response.json();
        setTodos(prev => [...prev, createdTodo]);
        setNewTodo('');
      } else {
        // The todo-service passes the validator's reason through on a rejection.
        const body = await response.json().catch(() => null);
        throw new Error(body?.message || 'Rejected by validation');
      }
    } catch (err) {
      console.error('Error creating todo:', err);
      setError(err.message);
      reportError(err, {
        attributes: { 'user.action': 'create_todo', 'todo.name': newTodo },
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Tick a todo on or off. PUT skips validation, so this never calls the agent.
  const toggleTodo = async (todo) => {
    try {
      const response = await fetch(`/todos/${todo.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: todo.name, done: !todo.done }),
      });
      if (!response.ok) throw new Error('Failed to update todo');
      const updated = await response.json();
      setTodos(prev => prev.map(t => (t.id === updated.id ? updated : t)));
    } catch (err) {
      console.error('Error updating todo:', err);
      setError('Failed to update todo');
      reportError(err, {
        attributes: { 'user.action': 'toggle_todo', 'todo.id': todo.id },
      });
    }
  };

  const deleteTodo = async (id) => {
    try {
      setIsLoading(true);
      const response = await fetch(`/todos/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setTodos(prev => prev.filter(todo => todo.id !== id));
      } else {
        throw new Error('Failed to delete todo');
      }
    } catch (err) {
      console.error('Error deleting todo:', err);
      setError('Failed to delete todo');
      reportError(err, {
        attributes: { 'user.action': 'delete_todo', 'todo.id': id },
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadNotifications = async () => {
    try {
      const response = await fetch('/notifications');
      if (response.ok) {
        const data = await response.json();
        setNotifications(data.slice(0, 10)); // Show only last 10
      }
    } catch (err) {
      console.error('Error loading notifications:', err);
    }
  };

  const clearNotifications = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/notifications', {
        method: 'DELETE',
      });

      if (response.ok) {
        setNotifications([]);
      } else {
        throw new Error('Failed to clear notifications');
      }
    } catch (err) {
      console.error('Error clearing notifications:', err);
      setError('Failed to clear notifications');
      reportError(err, {
        attributes: { 'user.action': 'clear_notifications' },
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app">
      <header className="masthead">
        <div className="topbar">
          <div className="brand">
            <img src="/opentelemetry-logo.svg" alt="OpenTelemetry" className="otel-logo" />
          </div>

          <div className="events" ref={eventsRef}>
            <button
              className="events-toggle"
              onClick={() => setEventsOpen(open => !open)}
              aria-expanded={eventsOpen}
              aria-controls="events-panel"
            >
              <svg className="bell" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              <span>Events</span>
              {notifications.length > 0 && <span className="badge">{notifications.length}</span>}
            </button>

            {eventsOpen && (
              <div className="events-panel" id="events-panel" role="region" aria-label="Events">
                <div className="events-head">
                  <button onClick={clearNotifications} className="ghost small" disabled={isLoading || notifications.length === 0}>
                    Clear
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="empty">No events yet.</p>
                ) : (
                  <ul className="event-list">
                    {notifications.map(notification => (
                      <li key={notification.id} className={`event ${notification.eventType}`}>
                        <span className="event-type">{notification.eventType === 'created' ? 'created' : 'deleted'}</span>
                        <span className="event-name">{notification.todoName}</span>
                        <time className="event-time">{new Date(notification.receivedAt).toLocaleTimeString()}</time>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="hero">
          <div className="hero-copy">
            <h1>Backlog</h1>
            <p className="hero-sub">Where good ideas wait for next sprint.</p>
          </div>

          {/* Decorative: the backlog pile. Tickets drop in one by one; the top one is about to fall. */}
          <svg className="pile" viewBox="0 60 420 220" aria-hidden="true">
            {PILE.map(([x, w, r, tone], i) => (
              <g
                key={i}
                className={`ticket ${tone}${i === PILE.length - 1 ? ' teeter' : ''}`}
                style={{ '--i': i, '--r': `${r}deg` }}
                transform={`translate(${x} ${244 - i * 29})`}
              >
                <g className="ticket-body">
                  <path d={ticketPath(w)} />
                  <line x1={w * 0.2} y1="5" x2={w * 0.2} y2="25" className="perf" />
                  <rect x={w * 0.2 + 12} y="9" width={w * 0.38} height="4" rx="2" className="scribble" />
                  <rect x={w * 0.2 + 12} y="17" width={w * 0.22} height="4" rx="2" className="scribble" />
                </g>
              </g>
            ))}
          </svg>
        </div>
      </header>

      <main className="main">
        <section className="todos" aria-labelledby="todos-heading">
          <form onSubmit={createTodo} className="add">
            <label htmlFor="new-todo" className="label">Add to the backlog</label>
            <div className="add-row">
              <input
                id="new-todo"
                type="text"
                value={newTodo}
                onChange={(e) => { setNewTodo(e.target.value); setError(''); }}
                placeholder="Something for next sprint…"
                disabled={isLoading}
                autoComplete="off"
                required
              />
              <button type="submit" className="primary" disabled={isLoading || !newTodo.trim()}>
                {isLoading ? 'Adding…' : 'Add'}
              </button>
            </div>
            {error && (
              <div className="rejection" role="alert">
                <span className="label rejection-label">Rejected</span>
                <span className="rejection-reason">{error}</span>
              </div>
            )}
          </form>

          <h2 id="todos-heading" className="label section-label">
            Next sprint, probably <span className="count">{todos.filter(t => !t.done).length}</span>
          </h2>

          {todos.length === 0 && !isLoading ? (
            <p className="empty">Backlog empty. Nobody will believe you.</p>
          ) : (
            <ul className="todo-list">
              {todos.map(todo => (
                <li key={todo.id} className={`todo${todo.done ? ' done' : ''}`}>
                  {/* The whole row ticks the item off. */}
                  <label className="todo-main">
                    <input
                      type="checkbox"
                      checked={!!todo.done}
                      onChange={() => toggleTodo(todo)}
                    />
                    <span className="check-box" aria-hidden="true" />
                    <TicketIcon />
                    <span className="todo-key">BL-{todo.id}</span>
                    <span className="todo-name">{todo.name}</span>
                  </label>
                  <button
                    onClick={() => deleteTodo(todo.id)}
                    className="trash"
                    disabled={isLoading}
                    aria-label={`Delete ${todo.name}`}
                    title="Delete"
                  >
                    <TrashIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

      </main>

      <footer className="footer">
        <span>Built with <span className="heart" aria-label="heart">♥</span> by</span>
        <img src="/dash0-logo.svg" alt="Dash0" className="dash0-logo" />
      </footer>
    </div>
  );
}

export default App;