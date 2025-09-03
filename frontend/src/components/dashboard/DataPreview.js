import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Space, Tag, Alert, Button } from 'antd';
import { EyeOutlined, FileTextOutlined, InfoCircleOutlined } from '@ant-design/icons';
import styled from 'styled-components';

const { Text, Title } = Typography;

const PreviewContainer = styled.div`
  .ant-table {
    font-size: 12px;
  }
  
  .ant-table-thead > tr > th {
    padding: 8px;
    font-size: 11px;
  }
  
  .ant-table-tbody > tr > td {
    padding: 6px 8px;
  }
`;

const DataPreview = ({ lendingFile, recoveryFile }) => {
  const [lendingData, setLendingData] = useState([]);
  const [recoveryData, setRecoveryData] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (lendingFile && recoveryFile && showPreview) {
      loadDataPreview();
    }
  }, [lendingFile, recoveryFile, showPreview]);

  const loadDataPreview = async () => {
    setLoading(true);
    
    try {
      // Simuler la lecture des fichiers CSV
      // En réalité, ceci serait géré par le backend
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Données d'exemple basées sur le format attendu
      const sampleLending = [
        { ref_date: '2024-01-01', INTERVAL: '09:00', '50': 5, '100': 3, '200': 2, '500': 1, '1000': 0, '2000': 0, '5000': 0 },
        { ref_date: '2024-01-01', INTERVAL: '10:00', '50': 8, '100': 4, '200': 3, '500': 2, '1000': 1, '2000': 0, '5000': 0 },
        { ref_date: '2024-01-01', INTERVAL: '11:00', '50': 12, '100': 6, '200': 4, '500': 3, '1000': 2, '2000': 1, '5000': 0 },
        { ref_date: '2024-01-01', INTERVAL: '12:00', '50': 15, '100': 8, '200': 5, '500': 4, '1000': 3, '2000': 2, '5000': 1 },
        { ref_date: '2024-01-01', INTERVAL: '13:00', '50': 18, '100': 10, '200': 7, '500': 5, '1000': 4, '2000': 3, '5000': 2 },
      ];

      const sampleRecovery = [
        { ref_date: '2024-01-01', INTERVAL: '09:00', '50': 2, '100': 1, '200': 1, '500': 0, '1000': 0, '2000': 0, '5000': 0 },
        { ref_date: '2024-01-01', INTERVAL: '10:00', '50': 4, '100': 2, '200': 1, '500': 1, '1000': 0, '2000': 0, '5000': 0 },
        { ref_date: '2024-01-01', INTERVAL: '11:00', '50': 6, '100': 3, '200': 2, '500': 1, '1000': 1, '2000': 0, '5000': 0 },
        { ref_date: '2024-01-01', INTERVAL: '12:00', '50': 8, '100': 4, '200': 3, '500': 2, '1000': 1, '2000': 1, '5000': 0 },
        { ref_date: '2024-01-01', INTERVAL: '13:00', '50': 10, '100': 5, '200': 4, '500': 3, '1000': 2, '2000': 1, '5000': 1 },
      ];

      setLendingData(sampleLending);
      setRecoveryData(sampleRecovery);
    } catch (error) {
      console.error('Erreur lors du chargement des données:', error);
    } finally {
      setLoading(false);
    }
  };

  const getLendingColumns = () => {
    if (!lendingData.length) return [];
    
    const baseColumns = [
      {
        title: 'Date',
        dataIndex: 'ref_date',
        key: 'ref_date',
        width: 100,
        fixed: 'left',
      },
      {
        title: 'Heure',
        dataIndex: 'INTERVAL',
        key: 'INTERVAL',
        width: 80,
        fixed: 'left',
      }
    ];

    // Colonnes dynamiques pour les montants
    const amountColumns = Object.keys(lendingData[0])
      .filter(key => key !== 'ref_date' && key !== 'INTERVAL')
      .map(key => ({
        title: `${key} XAF`,
        dataIndex: key,
        key: key,
        width: 80,
        align: 'center',
        render: (value) => (
          <Tag color={value > 0 ? 'blue' : 'default'}>
            {value}
          </Tag>
        )
      }));

    return [...baseColumns, ...amountColumns];
  };

  const getRecoveryColumns = () => {
    if (!recoveryData.length) return [];
    
    const baseColumns = [
      {
        title: 'Date',
        dataIndex: 'ref_date',
        key: 'ref_date',
        width: 100,
        fixed: 'left',
      },
      {
        title: 'Heure',
        dataIndex: 'INTERVAL',
        key: 'INTERVAL',
        width: 80,
        fixed: 'left',
      }
    ];

    // Colonnes dynamiques pour les montants
    const amountColumns = Object.keys(recoveryData[0])
      .filter(key => key !== 'ref_date' && key !== 'INTERVAL')
      .map(key => ({
        title: `${key} XAF`,
        dataIndex: key,
        key: key,
        width: 80,
        align: 'center',
        render: (value) => (
          <Tag color={value > 0 ? 'green' : 'default'}>
            {value}
          </Tag>
        )
      }));

    return [...baseColumns, ...amountColumns];
  };

  const calculateTotals = (data) => {
    if (!data.length) return {};
    
    const totals = {};
    const amountKeys = Object.keys(data[0]).filter(key => key !== 'ref_date' && key !== 'INTERVAL');
    
    amountKeys.forEach(key => {
      totals[key] = data.reduce((sum, row) => sum + (parseInt(row[key]) || 0), 0);
    });
    
    return totals;
  };

  const getLendingTotals = () => calculateTotals(lendingData);
  const getRecoveryTotals = () => calculateTotals(recoveryData);

  if (!lendingFile || !recoveryFile) {
    return null;
  }

  return (
    <Card 
      title={
        <Space>
          <FileTextOutlined />
          Aperçu des Données
        </Space>
      }
      size="small"
      style={{ marginTop: 16 }}
      extra={
        <Button
          type={showPreview ? 'default' : 'primary'}
          icon={<EyeOutlined />}
          onClick={() => setShowPreview(!showPreview)}
          size="small"
        >
          {showPreview ? 'Masquer' : 'Aperçu'}
        </Button>
      }
    >
      {showPreview && (
        <PreviewContainer>
          <Alert
            message="Format des données"
            description="Les colonnes numériques représentent le nombre de transactions par dénomination (50, 100, 200, 500, 1000, 2000, 5000 XAF)"
            type="info"
            showIcon
            icon={<InfoCircleOutlined />}
            style={{ marginBottom: 16 }}
          />

          {/* Aperçu des emprunts */}
          <div style={{ marginBottom: 24 }}>
            <Title level={5} style={{ color: '#1890ff', marginBottom: 8 }}>
              📈 Fichier Emprunts (Lending) - {lendingFile?.name}
            </Title>
            <Table
              columns={getLendingColumns()}
              dataSource={lendingData}
              size="small"
              pagination={false}
              scroll={{ x: 'max-content' }}
              loading={loading}
              rowKey={(record, index) => index}
            />
            
            {/* Totaux */}
            <div style={{ marginTop: 8, padding: '8px 12px', background: '#f0f8ff', borderRadius: 4 }}>
              <Text strong>Totaux: </Text>
              {Object.entries(getLendingTotals()).map(([key, value]) => (
                <Tag key={key} color="blue" style={{ margin: '2px 4px' }}>
                  {key}: {value}
                </Tag>
              ))}
            </div>
          </div>

          {/* Aperçu des remboursements */}
          <div style={{ marginBottom: 16 }}>
            <Title level={5} style={{ color: '#52c41a', marginBottom: 8 }}>
              📉 Fichier Remboursements (Recovery) - {recoveryFile?.name}
            </Title>
            <Table
              columns={getRecoveryColumns()}
              dataSource={recoveryData}
              size="small"
              pagination={false}
              scroll={{ x: 'max-content' }}
              loading={loading}
              rowKey={(record, index) => index}
            />
            
            {/* Totaux */}
            <div style={{ marginTop: 8, padding: '8px 12px', background: '#f6ffed', borderRadius: 4 }}>
              <Text strong>Totaux: </Text>
              {Object.entries(getRecoveryTotals()).map(([key, value]) => (
                <Tag key={key} color="green" style={{ margin: '2px 4px' }}>
                  {key}: {value}
                </Tag>
              ))}
            </div>
          </div>

          {/* Calcul de la provision */}
          <Alert
            message="Calcul de la Provision"
            description={
              <div>
                <Text>La provision est calculée comme suit :</Text>
                <ul style={{ margin: '8px 0', paddingLeft: 20 }}>
                  <li>Pour chaque ligne : somme = (50×n50) + (100×n100) + (200×n200) + ...</li>
                  <li>Différence = Emprunts - Remboursements</li>
                  <li>Solde cumulatif = somme des différences</li>
                  <li>Provision = maximum du solde cumulatif</li>
                </ul>
              </div>
            }
            type="success"
            showIcon
            style={{ marginTop: 16 }}
          />
        </PreviewContainer>
      )}
    </Card>
  );
};

export default DataPreview;





