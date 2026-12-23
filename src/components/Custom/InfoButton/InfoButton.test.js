import {
  QueryClient,
  QueryClientProvider,
} from 'react-query';
import { MemoryRouter } from 'react-router-dom';

import {
  screen,
  waitFor,
} from '@folio/jest-config-stripes/testing-library/react';
import userEvent from '@folio/jest-config-stripes/testing-library/user-event';
import {
  CalloutContext,
  StripesContext,
  useOkapiKy,
  useStripes,
} from '@folio/stripes/core';

import '../../../../test/jest/__mock__';
import renderWithIntl from '../../../../test/jest/helpers/renderWithIntl';
import {
  API_CUSTOM_REPORTS,
  API_FILES,
} from '../../../util/constants';
import InfoButton from './InfoButton';

jest.mock('@folio/stripes/smart-components');

const customReport = {
  id: 'f2c8a2ed-1048-4beb-9ea3-d438f334cc44',
  year: 2020,
  note: 'foo',
  fileId: '4e35efc4-c0d0-4a2c-864a-05c14e6f69ed',
  fileName: 'file.txt',
  fileSize: 8,
  providerId: 'e67924ee-aa00-454e-8fd0-c3f81339d20e',
};

const udpLabel = 'American Chemical Society';
const doDownloadFile = jest.fn();
const onReloadStatistics = jest.fn();
const sendCallout = jest.fn();

const handlers = {
  doDownloadFile,
  onReloadStatistics,
};

describe('InfoButton', () => {
  let stripes;
  let ky;
  let queryClient;

  const renderInfoButton = (report = customReport) => renderWithIntl(
    <StripesContext.Provider value={stripes}>
      <CalloutContext.Provider value={{ sendCallout }}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <InfoButton
              customReport={report}
              handlers={handlers}
              udpLabel={udpLabel}
            />
          </MemoryRouter>
        </QueryClientProvider>
      </CalloutContext.Provider>
    </StripesContext.Provider>
  );

  const confirmDelete = async () => {
    await userEvent.click(screen.getByRole('button', { name: /report 2020 - foo/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Icon Delete custom report' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));
  };

  const expectErrorCallout = (error) => waitFor(() => {
    expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
      type: 'error',
      message: expect.stringContaining(error.message),
    }));
  });

  beforeEach(() => {
    jest.clearAllMocks();

    stripes = useStripes();
    queryClient = new QueryClient();

    ky = {
      delete: jest.fn().mockResolvedValue(null),
    };

    useOkapiKy.mockReturnValue(ky);
  });

  test('has no permission', async () => {
    stripes.hasPerm = () => false;

    renderInfoButton();

    const iconButton = screen.getByRole('button', { name: /report 2020 - foo/ });
    await userEvent.click(iconButton);
    expect(screen.queryByText('Delete custom report')).not.toBeInTheDocument();
  });

  test('renders report info', async () => {
    stripes.hasPerm = () => true;

    renderInfoButton();

    const iconButton = screen.getByRole('button', { name: /report 2020 - foo/ });
    await userEvent.click(iconButton);
    expect(screen.getByText('American Chemical Society')).toBeVisible();

    const downloadButton = screen.getByRole('button', { name: 'Icon Download file.txt' });
    expect(downloadButton).toBeInTheDocument();

    await userEvent.click(downloadButton);
    expect(doDownloadFile).toHaveBeenCalled();

    const deleteButton = screen.getByRole('button', { name: 'Icon Delete custom report' });
    expect(deleteButton).toBeInTheDocument();

    await userEvent.click(deleteButton);
    const deleteReport = screen.getByRole('heading', { name: 'Delete report?' });
    expect(deleteReport).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));

    expect(ky.delete).toHaveBeenNthCalledWith(
      1,
      `${API_FILES}/${customReport.fileId}`,
      { headers: { 'Content-Type': 'application/json' } }
    );

    expect(ky.delete).toHaveBeenNthCalledWith(
      2,
      `${API_CUSTOM_REPORTS}/${customReport.id}`,
      {}
    );

    expect(screen.queryByRole('heading', { name: 'Delete report?' })).not.toBeInTheDocument();
    expect(onReloadStatistics).toHaveBeenCalledTimes(1);
  });

  test('deletes a custom report without a file', async () => {
    stripes.hasPerm = () => true;

    renderInfoButton({ ...customReport, fileId: null });

    await confirmDelete();

    expect(ky.delete).toHaveBeenCalledTimes(1);
    expect(ky.delete).toHaveBeenCalledWith(
      `${API_CUSTOM_REPORTS}/${customReport.id}`,
      {}
    );
    expect(onReloadStatistics).toHaveBeenCalledTimes(1);
  });

  test('shows an error and keeps the report if deleting its file fails', async () => {
    stripes.hasPerm = () => true;

    const error = new Error('Deleting the file failed');

    ky.delete.mockRejectedValue(error);

    renderInfoButton();

    await confirmDelete();

    await expectErrorCallout(error);

    expect(sendCallout).toHaveBeenCalledTimes(1);
    expect(ky.delete).toHaveBeenCalledTimes(1);
    expect(ky.delete).toHaveBeenCalledWith(`${API_FILES}/${customReport.fileId}`, expect.anything());
    expect(onReloadStatistics).not.toHaveBeenCalled();
  });

  test('shows an error if deleting the report fails', async () => {
    stripes.hasPerm = () => true;

    const error = new Error('Deleting the report failed');

    ky.delete.mockRejectedValue(error);

    renderInfoButton({ ...customReport, fileId: null });

    await confirmDelete();

    await expectErrorCallout(error);

    expect(sendCallout).toHaveBeenCalledTimes(1);
    expect(onReloadStatistics).not.toHaveBeenCalled();
  });
});
