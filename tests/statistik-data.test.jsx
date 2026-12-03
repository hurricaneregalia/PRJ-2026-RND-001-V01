import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import StatistikData from '@/components/ui/statistik-data';

describe('StatistikData', () => {
  it('menampilkan angka dari props', () => {
    render(
      <StatistikData
        data={{
          hadir: 12,
          sakit: 3,
          izin: 4,
          alfa: 5,
          totalSiswa: 24,
          lakiLaki: 10,
          perempuan: 14,
        }}
      />,
    );

    expect(screen.getByText('Hadir 12')).toBeInTheDocument();
    expect(screen.getByText('Sakit 3')).toBeInTheDocument();
    expect(screen.getByText('Izin 4')).toBeInTheDocument();
    expect(screen.getByText('Alfa 5')).toBeInTheDocument();
    expect(screen.getByText('Total siswa 24')).toBeInTheDocument();
    expect(screen.getByText('Laki-laki 10')).toBeInTheDocument();
    expect(screen.getByText('Perempuan 14')).toBeInTheDocument();
  });

  it('tidak menampilkan nilai hardcode 135 saat props diberikan', () => {
    render(<StatistikData data={{ hadir: 1, totalSiswa: 2 }} />);

    expect(screen.queryByText('Hadir 135')).not.toBeInTheDocument();
    expect(screen.queryByText('Total siswa 135')).not.toBeInTheDocument();
  });

  it('menampilkan 0 saat props tidak diberikan', () => {
    render(<StatistikData />);

    expect(screen.getByText('Hadir 0')).toBeInTheDocument();
    expect(screen.getByText('Sakit 0')).toBeInTheDocument();
    expect(screen.getByText('Izin 0')).toBeInTheDocument();
    expect(screen.getByText('Alfa 0')).toBeInTheDocument();
    expect(screen.getByText('Total siswa 0')).toBeInTheDocument();
    expect(screen.getByText('Laki-laki 0')).toBeInTheDocument();
    expect(screen.getByText('Perempuan 0')).toBeInTheDocument();
  });

  it('menampilkan 0 untuk nilai kosong atau tidak valid', () => {
    render(
      <StatistikData
        data={{
          hadir: '',
          sakit: 'abc',
          izin: null,
          alfa: undefined,
          totalSiswa: NaN,
          lakiLaki: -0,
          perempuan: {},
        }}
      />,
    );

    expect(screen.getByText('Hadir 0')).toBeInTheDocument();
    expect(screen.getByText('Sakit 0')).toBeInTheDocument();
    expect(screen.getByText('Izin 0')).toBeInTheDocument();
    expect(screen.getByText('Alfa 0')).toBeInTheDocument();
    expect(screen.getByText('Total siswa 0')).toBeInTheDocument();
    expect(screen.getByText('Laki-laki 0')).toBeInTheDocument();
    expect(screen.getByText('Perempuan 0')).toBeInTheDocument();
  });
});
