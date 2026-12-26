# Local PHP only. Production is Apache + PHP 8.3 on the VPS.
FROM php:8.3-apache
RUN a2enmod rewrite headers && docker-php-ext-install pdo_mysql \
 && echo "ServerName localhost" >> /etc/apache2/apache2.conf
