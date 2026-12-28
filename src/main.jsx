import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { MotionConfig } from 'motion/react';

/* Order matters: Mantine's component layer first, then the JasadPlus tokens and
   baseline so project variables win where they overlap. */
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import './styles/tokens.css';
import './styles/global.css';

import App from './App.jsx';
import { theme } from './theme.js';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light">
      <MotionConfig reducedMotion="user">
        <Notifications position="top-right" limit={4} zIndex={4000} />
        <App />
      </MotionConfig>
    </MantineProvider>
  </StrictMode>,
);
