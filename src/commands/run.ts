export const run = async (command: () => Promise<void> | void) => {
  try {
    await command();
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'The command failed');
    process.exitCode = 1;
  }
};
