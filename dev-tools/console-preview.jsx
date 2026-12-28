/* eslint-disable react-refresh/only-export-components */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Badge, Button as MButton, Group, MantineProvider, Paper, Select, SimpleGrid, Table, TextInput, Title,
} from '@mantine/core';
import {
  IconArrowRight, IconClipboardText, IconFileSpreadsheet, IconRefresh, IconUsers,
} from '@tabler/icons-react';
import '@mantine/core/styles.css';
import '../src/styles/tokens.css';
import '../src/styles/global.css';
import { theme } from '../src/theme.js';
import Sidebar from '../src/components/Sidebar.jsx';
import shell from '../src/components/AppShell.module.css';
import { Button, PageHeader, StatCard, StatusBadge } from '../src/components/ui.jsx';

const scheme = new URLSearchParams(window.location.search).get('scheme') === 'dark' ? 'dark' : 'light';

function Preview() {
  return (
    <div className={shell.shell}>
      <div className={shell.mobileBar}>
        <span className={shell.mobileBrand}>ARPIS</span>
        <span className={shell.mobileSub}>by JasadPlus</span>
      </div>
      <Sidebar
        setActivePage={() => {}}
        activePage="dashboard"
        onHome={() => {}}
        menuOpen={false}
        onCloseMenu={() => {}}
        onSignOut={() => {}}
      />
      <main className={shell.main}>
        <div className={shell.content}>
          <PageHeader
            eyebrow="Registry console"
            title="Dashboard"
            subtitle="Departmental results, registrations and the current session at a glance."
            actions={(
              <>
                <Button icon={IconArrowRight}>Open results</Button>
                <Button variant="ghost" icon={IconRefresh}>Refresh</Button>
              </>
            )}
          />

          <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="lg" mb="lg">
            <StatCard icon={IconUsers} label="Students" value={2547} note="Enrolled in the current session" />
            <StatCard icon={IconClipboardText} label="Results entered" value={172695} note="Across all departments" />
            <StatCard icon={IconFileSpreadsheet} label="Broadsheets" value={18} note="Generated this session" accent />
            <StatCard icon={IconArrowRight} label="Awaiting approval" value={3} note="Carry-over cases" />
          </SimpleGrid>

          <Paper withBorder p="lg" mb="md" radius="lg">
            <Group justify="space-between" align="center" mb="md">
              <Title order={3}>Recent results</Title>
              <StatusBadge tone="success">Published</StatusBadge>
            </Group>
            <Table.ScrollContainer minWidth={620}>
            <Table verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Matric no.</Table.Th>
                  <Table.Th>Student</Table.Th>
                  <Table.Th>Department</Table.Th>
                  <Table.Th>GPA</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {[
                  ['CSC/22/001', 'OBI Martina', 'Computer Science', '4.72', 'Pass'],
                  ['CSC/22/002', 'OKAFOR Daniel', 'Computer Science', '3.88', 'Pass'],
                  ['CSC/22/003', 'EZE Grace', 'Computer Science', '3.15', 'Carry-over'],
                ].map(([matric, name, dept, gpa, status]) => (
                  <Table.Tr key={matric}>
                    <Table.Td><span className="jp-mono">{matric}</span></Table.Td>
                    <Table.Td>{name}</Table.Td>
                    <Table.Td>{dept}</Table.Td>
                    <Table.Td>{gpa}</Table.Td>
                    <Table.Td>
                      <Badge color={status === 'Pass' ? 'green' : 'yellow'} variant="light" radius="sm">
                        {status}
                      </Badge>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            </Table.ScrollContainer>
          </Paper>

          <Paper withBorder p="lg" radius="lg">
            <Title order={3} mb="md">Record lookup</Title>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
              <TextInput label="Student or matric number" placeholder="e.g. CSC/22/001" />
              <Select label="Session" defaultValue="2024/2025" data={['2024/2025', '2023/2024']} />
            </SimpleGrid>
            <Group mt="md">
              <Button>Save changes</Button>
              <Button variant="ghost">Cancel</Button>
              <Button variant="danger">Delete record</Button>
              <MButton variant="default" radius={0}>Mantine default</MButton>
            </Group>
          </Paper>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme={scheme}>
      <Preview />
    </MantineProvider>
  </StrictMode>,
);
