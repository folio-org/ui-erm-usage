import {
  QueryClient,
  QueryClientProvider,
} from 'react-query';

import {
  screen,
  waitFor,
  within,
} from '@folio/jest-config-stripes/testing-library/react';
import userEvent from '@folio/jest-config-stripes/testing-library/user-event';
import {
  CalloutContext,
  StripesContext,
  useOkapiKy,
  useStripes,
} from '@folio/stripes/core';

import renderWithIntl from '../../../../test/jest/helpers';
import { API_COUNTER_REPORTS } from '../../../util/constants';
import ReportInfoButton from './ReportInfoButton';

jest.mock('@folio/stripes-components/lib/Icon', () => {
  return ({ icon }) => (
    <span>
      Icon
      <span>{icon}</span>
    </span>
  );
});

const reportDefault = {
  id: '1ad95437-4f1b-4f3b-9654-622ff28d271d',
  downloadTime: '2020-06-11T01:24:00.948+00:00',
  release: '4',
  reportName: 'JR1',
  yearMonth: '2019-01',
  providerId: 'd54f9d37-7759-44b6-a621-f950e6332d32',
};

const reportEditedManually = {
  id: '85982ccd-5dd1-4eeb-9b44-d198e92de953',
  downloadTime: '2025-03-25T09:26:02.075+00:00',
  release: '5',
  reportName: 'TR',
  yearMonth: '2022-01',
  providerId: 'd54f9d37-7759-44b6-a621-f950e6332d32',
  reportEditedManually: true,
  editReason: 'fix report manually',
};

const reportFailed = {
  id: 'e75400fa-d6e0-48be-b083-2b11ab5a6e8a',
  downloadTime: '2020-07-09T01:08:05.231+00:00',
  failedAttempts: 5,
  failedReason:
    'Report not valid: Exception{ Severity=ERROR, Message=Usage No Longer Available for Requested Dates }',
  release: '4',
  reportName: 'JR1',
  yearMonth: '2019-11',
  providerId: 'd54f9d37-7759-44b6-a621-f950e6332d32',
};

const report3030 = {
  id: 'e75400fa-d6e0-48be-b083-2b11ab5a6e8a',
  downloadTime: '2020-07-09T01:08:05.231+00:00',
  failedAttempts: 5,
  failedReason:
    'Report not valid: Exception{Number=3030, Severity=ERROR, Message=No Usage Available for Requested Dates}',
  release: '4',
  reportName: 'JR1',
  yearMonth: '2019-11',
  providerId: 'd54f9d37-7759-44b6-a621-f950e6332d32',
};

const report3031 = {
  id: 'e75400fa-d6e0-48be-b083-2b11ab5a6e8a',
  downloadTime: '2020-07-09T01:08:05.231+00:00',
  failedAttempts: 1,
  failedReason: 'Report not valid: Exception{Number=3031, Severity=ERROR, Message=Usage Not Ready for Requested Dates}',
  release: '5',
  reportName: 'TR',
  yearMonth: '2025-07',
  providerId: '653afd8c-239f-406c-b765-489774b6ec26',
};

const report3032 = {
  id: 'e75400fa-d6e0-48be-b083-2b11ab5a6e8a',
  downloadTime: '2020-07-09T01:08:05.231+00:00',
  failedAttempts: 1,
  failedReason:
    'Report not valid: Exception{Number=3032, Severity=ERROR, Message=Usage No Longer Available for Requested Dates}',
  release: '5',
  reportName: 'TR',
  yearMonth: '2025-07',
  providerId: '653afd8c-239f-406c-b765-489774b6ec26',
};

const withApiExceptions = (codes, failedReason = 'Report not valid') => ({
  id: 'e75400fa-d6e0-48be-b083-2b11ab5a6e8a',
  downloadTime: '2020-07-09T01:08:05.231+00:00',
  failedAttempts: 1,
  failedReason,
  apiExceptions: codes.map((code) => ({ code, message: `Message ${code}` })),
  release: '5.1',
  reportName: 'TR',
  yearMonth: '2025-07',
  providerId: '653afd8c-239f-406c-b765-489774b6ec26',
});

const sendCallout = jest.fn();

const renderReportInfoButton = (stripes, report, handlers, client, udpLabel = 'American Chemical Society') => {
  const component = (
    <StripesContext.Provider value={stripes}>
      <CalloutContext.Provider value={{ sendCallout }}>
        <ReportInfoButton handlers={handlers} report={report} udpLabel={udpLabel} />
      </CalloutContext.Provider>
    </StripesContext.Provider>
  );

  return renderWithIntl(
    client
      ? <QueryClientProvider client={client}>{component}</QueryClientProvider>
      : component
  );
};

describe('ReportInfoButton', () => {
  let stripes;
  let queryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    stripes = useStripes();
    queryClient = new QueryClient();
  });

  it('should render `checked` icon and `success` style for default report', () => {
    renderReportInfoButton(stripes, reportDefault);

    const iconButton = screen.getByRole('button', { name: /open report info/i });
    expect(within(iconButton).getByText('check-circle')).toBeInTheDocument();
    expect(iconButton).toHaveClass('success');
  });

  it('should render `edit` icon and `success` style for manual edited report', () => {
    renderReportInfoButton(stripes, reportEditedManually);

    const iconButton = screen.getByRole('button', { name: /open report info/i });
    expect(within(iconButton).getByText('edit')).toBeInTheDocument();
    expect(iconButton).toHaveClass('success');
  });

  it('should render `times` icon and `danger` style for failed report', () => {
    renderReportInfoButton(stripes, reportFailed);

    const iconButton = screen.getByRole('button', { name: /open report info/i });
    expect(within(iconButton).getByText('times-circle')).toBeInTheDocument();
    expect(iconButton).toHaveClass('danger');
  });

  it('should render `default` icon anf `success` style for error 3030', () => {
    renderReportInfoButton(stripes, report3030);

    const iconButton = screen.getByRole('button', { name: /open report info/i });
    expect(within(iconButton).getByText('default')).toBeInTheDocument();
    expect(iconButton).toHaveClass('success');
  });

  it('should render `calendar` icon and `yellow` style for error 3031', () => {
    renderReportInfoButton(stripes, report3031);

    const iconButton = screen.getByRole('button', { name: /open report info/i });
    expect(within(iconButton).getByText('calendar')).toBeInTheDocument();
    expect(iconButton).toHaveClass('yellow');
  });

  it('should render `calendar` icon and `danger` style for error 3032', () => {
    renderReportInfoButton(stripes, report3032);

    const iconButton = screen.getByRole('button', { name: /open report info/i });
    expect(within(iconButton).getByText('calendar')).toBeInTheDocument();
    expect(iconButton).toHaveClass('danger');
  });

  describe('with apiExceptions', () => {
    it.each([
      [3030, 'default', 'success'],
      [3031, 'calendar', 'yellow'],
      [3032, 'calendar', 'danger'],
    ])('should take code %s from apiExceptions', (code, icon, cssClass) => {
      renderReportInfoButton(stripes, withApiExceptions([code]));

      const iconButton = screen.getByRole('button', { name: /open report info/i });
      expect(within(iconButton).getByText(icon)).toBeInTheDocument();
      expect(iconButton).toHaveClass(cssClass);
    });

    it('should use the lowest code if there are several', () => {
      renderReportInfoButton(stripes, withApiExceptions([3032, 3030]));

      const iconButton = screen.getByRole('button', { name: /open report info/i });
      expect(within(iconButton).getByText('default')).toBeInTheDocument();
      expect(iconButton).toHaveClass('success');
    });

    it('should prefer apiExceptions over failedReason', () => {
      renderReportInfoButton(
        stripes,
        withApiExceptions([3031], 'Report not valid: Exception{Number=3030, Severity=ERROR}')
      );

      const iconButton = screen.getByRole('button', { name: /open report info/i });
      expect(within(iconButton).getByText('calendar')).toBeInTheDocument();
      expect(iconButton).toHaveClass('yellow');
    });

    it('should work without failedReason', () => {
      renderReportInfoButton(stripes, withApiExceptions([3031], null));

      const iconButton = screen.getByRole('button', { name: /open report info/i });
      expect(within(iconButton).getByText('calendar')).toBeInTheDocument();
      expect(iconButton).toHaveClass('yellow');
    });
  });

  it('reloads statistics after successfully deleting a report', async () => {
    stripes.hasPerm = () => true;

    const onReloadStatistics = jest.fn();
    const handlers = { onReloadStatistics };
    const ky = {
      delete: jest.fn().mockResolvedValue(null),
    };

    useOkapiKy.mockReturnValue(ky);

    renderReportInfoButton(stripes, reportDefault, handlers, queryClient);

    await userEvent.click(screen.getByRole('button', { name: /open report info/i }));
    await userEvent.click(document.getElementById('delete-report-button'));
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));

    expect(ky.delete).toHaveBeenCalledWith(
      `${API_COUNTER_REPORTS}/${reportDefault.id}`,
      {}
    );
    expect(onReloadStatistics).toHaveBeenCalledTimes(1);
    expect(sendCallout).not.toHaveBeenCalled();
  });

  it('shows an error and does not reload statistics if deleting a report fails', async () => {
    stripes.hasPerm = () => true;

    const error = new Error('Delete failed');
    const onReloadStatistics = jest.fn();
    const ky = {
      delete: jest.fn().mockRejectedValue(error),
    };

    useOkapiKy.mockReturnValue(ky);

    renderReportInfoButton(stripes, reportDefault, { onReloadStatistics }, queryClient);

    await userEvent.click(screen.getByRole('button', { name: /open report info/i }));
    await userEvent.click(document.getElementById('delete-report-button'));
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));

    await waitFor(() => {
      expect(sendCallout).toHaveBeenCalledWith(expect.objectContaining({
        type: 'error',
        message: expect.stringContaining(error.message),
      }));
    });

    expect(onReloadStatistics).not.toHaveBeenCalled();
  });
});
